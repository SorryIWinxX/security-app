import { randomUUID } from 'node:crypto';
import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import { hashPassword, temporaryPassword } from '../auth/password';
import { User } from '../auth/user.entity';
import type { CompanyDto } from '../companies/company.dto';
import { Company } from '../companies/company.entity';
import { isDuplicate } from '../database/is-duplicate';
import { contains } from '../jobs/jobs.service';
import { Opening, type OpeningStatus } from '../openings/opening.entity';
import type { SavedId } from '../openings/saved-id.dto';
import type { AdminCompany, ApplicantPage, CompanyAccess, CompanyPage, ListDto, NewCompanyDto, OpeningPage } from './admin.dto';

const PAGE_SIZE = 20;

const pageOf = (page = 1) => ({ skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE });

/** Every change says in the log which admin did it, by id. */
@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(private readonly dataSource: DataSource) {}

  async companies({ search = '', page }: ListDto): Promise<CompanyPage> {
    const text = contains(search);
    const [companies, total] = await this.dataSource.manager.findAndCount(Company, {
      where: search === '' ? {} : [{ name: text }, { nit: text }, { city: text }],
      order: { name: 'ASC', id: 'ASC' },
      ...pageOf(page),
    });
    return { items: await this.withDetails(companies), total, pageSize: PAGE_SIZE };
  }

  async company(id: string): Promise<AdminCompany> {
    const [company] = await this.withDetails(await this.dataSource.manager.findBy(Company, { id }));
    if (company === undefined) throw new NotFoundException('No encontramos esa empresa.');
    return company;
  }

  async createCompany({ email, ...values }: NewCompanyDto, adminId: string): Promise<CompanyAccess> {
    const password = temporaryPassword();
    const passwordHash = await hashPassword(password);
    const id = randomUUID();
    await this.dataSource
      .transaction(async (manager) => {
        await manager.insert(Company, { id, ...values });
        await manager.insert(User, {
          email,
          passwordHash,
          role: 'company',
          companyId: id,
          mustChangePassword: true,
        });
      })
      .catch(explainDuplicate);
    this.logger.log(`Company ${id} created by user ${adminId}.`);
    return { id, email, temporaryPassword: password };
  }

  async updateCompany(id: string, values: CompanyDto, adminId: string): Promise<SavedId> {
    const { affected } = await this.dataSource.manager.update(Company, id, values).catch(explainDuplicate);
    return this.changed(affected, id, 'Company', 'edited', adminId, 'No encontramos esa empresa.');
  }

  async setCompanyActive(id: string, active: boolean, adminId: string): Promise<SavedId> {
    const { affected } = await this.dataSource.manager.update(Company, id, { active });
    const action = active ? 'activated' : 'suspended';
    return this.changed(affected, id, 'Company', action, adminId, 'No encontramos esa empresa.');
  }

  /** Creates the account of a company, or replaces its email and password and ends its sessions. */
  async giveAccess(id: string, email: string, adminId: string): Promise<CompanyAccess> {
    const password = temporaryPassword();
    const passwordHash = await hashPassword(password);
    await this.dataSource
      .transaction(async (manager) => {
        // The lock makes two requests at once create one account, not fail.
        const company = await manager.findOne(Company, {
          where: { id },
          lock: { mode: 'pessimistic_write' },
        });
        if (company === null) throw new NotFoundException('No encontramos esa empresa.');
        const account = { email, passwordHash, mustChangePassword: true };
        const { affected } = await manager.update(
          User,
          { companyId: id },
          { ...account, tokenVersion: () => 'token_version + 1' },
        );
        if (affected === 0) await manager.insert(User, { ...account, role: 'company', companyId: id });
      })
      .catch(explainDuplicate);
    this.logger.log(`Company ${id} got a new access from user ${adminId}.`);
    return { id, email, temporaryPassword: password };
  }

  async openings({ search = '', page }: ListDto): Promise<OpeningPage> {
    const text = contains(search);
    const [openings, total] = await this.dataSource.manager.findAndCount(Opening, {
      where: search === '' ? {} : [{ title: text }, { city: text }, { company: { name: text } }],
      relations: { company: true },
      order: { publishedAt: 'DESC', id: 'ASC' },
      ...pageOf(page),
    });
    const items = openings.map(({ id, title, city, status, publishedAt, company }) => ({
      id,
      title,
      city,
      status,
      publishedAt,
      company: company.name,
      companyActive: company.active,
    }));
    return { items, total, pageSize: PAGE_SIZE };
  }

  async setOpeningStatus(id: string, status: OpeningStatus, adminId: string): Promise<SavedId> {
    const { affected } = await this.dataSource.manager.update(Opening, id, { status });
    const action = status === 'open' ? 'reopened' : 'closed';
    return this.changed(affected, id, 'Opening', action, adminId, 'No encontramos esa vacante.');
  }

  async applicants({ search = '', page }: ListDto): Promise<ApplicantPage> {
    const text = contains(search);
    const role = 'candidate';
    const [users, total] = await this.dataSource.manager.findAndCount(User, {
      where: search === '' ? { role } : [{ role, email: text }, { role, candidate: { name: text } }],
      relations: { candidate: true },
      order: { candidate: { name: 'ASC' }, id: 'ASC' },
      ...pageOf(page),
    });
    const items = users.map(({ id, email, active, candidate }) => ({
      id,
      name: candidate?.name ?? '',
      email,
      city: candidate?.city ?? '',
      active,
    }));
    return { items, total, pageSize: PAGE_SIZE };
  }

  /** Only applicants: an admin cannot lock out another admin, or themselves. */
  async setApplicantActive(id: string, active: boolean, adminId: string): Promise<SavedId> {
    const { affected } = await this.dataSource.manager.update(User, { id, role: 'candidate' }, { active });
    const action = active ? 'activated' : 'suspended';
    return this.changed(affected, id, 'User', action, adminId, 'No encontramos a ese aspirante.');
  }

  private async withDetails(companies: readonly Company[]): Promise<AdminCompany[]> {
    const { manager } = this.dataSource;
    const ids = companies.map(({ id }) => id);
    const [accounts, openings] = await Promise.all([
      manager.findBy(User, { companyId: In(ids) }),
      manager.find(Opening, {
        select: { id: true, companyId: true },
        where: { companyId: In(ids), status: 'open' },
      }),
    ]);
    return companies.map((company) => ({
      ...company,
      email: accounts.find(({ companyId }) => companyId === company.id)?.email ?? null,
      openJobs: openings.filter(({ companyId }) => companyId === company.id).length,
    }));
  }

  private changed(
    affected: number | undefined,
    id: string,
    what: string,
    action: string,
    adminId: string,
    missing: string,
  ): SavedId {
    if (affected !== 1) throw new NotFoundException(missing);
    this.logger.log(`${what} ${id} ${action} by user ${adminId}.`);
    return { id };
  }
}

function explainDuplicate(error: unknown): never {
  if (isDuplicate(error, 'email')) throw new ConflictException('Ese correo ya tiene una cuenta.');
  if (isDuplicate(error, 'nit')) throw new ConflictException('Ya hay una empresa con ese NIT.');
  throw error;
}
