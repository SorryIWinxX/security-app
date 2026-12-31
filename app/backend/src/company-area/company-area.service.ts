import { randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, In, Not } from 'typeorm';
import { statusesBefore } from '../applications/application-rules';
import { Application } from '../applications/application.entity';
import { User } from '../auth/user.entity';
import type { CompanyProfileDto } from '../companies/company.dto';
import { Company } from '../companies/company.entity';
import type { SavedApplication } from '../me/me.dto';
import { Opening, type OpeningStatus } from '../openings/opening.entity';
import type { DecisionDto, OpeningDto, OpeningWithApplications, OwnOpening } from './company-area.dto';

/**
 * What a company does with its own openings. Every method gets the company of the account and
 * uses it in the query, so what belongs to another one answers like what does not exist.
 */
@Injectable()
export class CompanyAreaService {
  constructor(private readonly dataSource: DataSource) {}

  async updateProfile(companyId: string, profile: CompanyProfileDto): Promise<Company> {
    const { manager } = this.dataSource;
    await manager.update(Company, companyId, profile);
    return manager.findOneByOrFail(Company, { id: companyId });
  }

  async openings(companyId: string): Promise<OwnOpening[]> {
    const openings = await this.dataSource.manager.find(Opening, {
      where: { companyId },
      order: { status: 'ASC', publishedAt: 'DESC', id: 'ASC' },
    });
    const counts = await this.dataSource.manager
      .createQueryBuilder(Application, 'application')
      .innerJoin('application.opening', 'opening')
      .select('opening.id', 'id')
      .addSelect('COUNT(*)', 'applications')
      .addSelect("SUM(application.status = 'submitted')", 'submitted')
      .where("opening.companyId = :companyId AND application.status <> 'withdrawn'", { companyId })
      .groupBy('opening.id')
      .getRawMany<{ id: string; applications: string; submitted: string }>();
    const byId = new Map(counts.map((count) => [count.id, count]));
    return openings.map((opening) => ({
      ...opening,
      applications: Number(byId.get(opening.id)?.applications ?? 0),
      submitted: Number(byId.get(opening.id)?.submitted ?? 0),
    }));
  }

  /** An opening and who applied. Someone who withdrew is left out: they no longer share their data. */
  async opening(companyId: string, id: string): Promise<OpeningWithApplications> {
    const opening = (await this.openings(companyId)).find((item) => item.id === id);
    if (opening === undefined) throw new NotFoundException('No encontramos esa vacante.');
    const { manager } = this.dataSource;
    const applications = await manager.find(Application, {
      where: { openingId: id, status: Not('withdrawn') },
      relations: { candidate: true },
      order: { createdAt: 'DESC', id: 'ASC' },
    });
    const accounts = await manager.find(User, {
      where: { candidateId: In(applications.map(({ candidateId }) => candidateId)) },
    });
    const emails = new Map(accounts.map(({ candidateId, email }) => [candidateId, email]));
    return {
      opening,
      applications: applications.map(({ id: applicationId, status, createdAt, candidate }) => ({
        id: applicationId,
        status,
        createdAt,
        applicant: {
          name: candidate.name,
          role: candidate.role,
          city: candidate.city,
          summary: candidate.summary,
          email: emails.get(candidate.id) ?? null,
        },
      })),
    };
  }

  async create(companyId: string, values: OpeningDto): Promise<{ id: string }> {
    const id = randomUUID();
    await this.dataSource.manager.insert(Opening, {
      ...checked(values),
      id,
      companyId,
      status: 'open',
      publishedAt: new Date(),
    });
    return { id };
  }

  async update(companyId: string, id: string, values: OpeningDto): Promise<{ id: string }> {
    return this.change(companyId, id, checked(values));
  }

  setStatus(companyId: string, id: string, status: OpeningStatus): Promise<{ id: string }> {
    return this.change(companyId, id, { status });
  }

  /**
   * Moves an application on. The update has the rule in its condition, so if the person withdraws
   * at the same moment only the first change counts.
   */
  async decide(companyId: string, id: string, { status }: DecisionDto): Promise<SavedApplication> {
    const { manager } = this.dataSource;
    const own = await manager.existsBy(Application, { id, opening: { companyId } });
    if (!own) throw new NotFoundException('No encontramos esa postulación.');
    const { affected } = await manager.update(
      Application,
      { id, status: In(statusesBefore(status)) },
      { status },
    );
    if (affected !== 1) throw new ConflictException('Esta postulación cambió y ya no admite ese paso.');
    return { id, status };
  }

  private async change(companyId: string, id: string, values: Partial<Opening>): Promise<{ id: string }> {
    const { affected } = await this.dataSource.manager.update(Opening, { id, companyId }, values);
    if (affected !== 1) throw new NotFoundException('No encontramos esa vacante.');
    return { id };
  }
}

function checked(values: OpeningDto) {
  const { salaryMin = null, salaryMax = null } = values;
  if (salaryMin !== null && salaryMax !== null && salaryMin > salaryMax) {
    throw new BadRequestException('El salario mínimo no puede superar el máximo.');
  }
  return { ...values, salaryMin, salaryMax };
}
