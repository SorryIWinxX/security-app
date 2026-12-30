import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import { statusesBefore } from '../applications/application-rules';
import { Application, isActive } from '../applications/application.entity';
import { User } from '../auth/user.entity';
import { withLockedCandidate } from '../candidates/candidate-lock';
import { Candidate } from '../candidates/candidate.entity';
import { Opening } from '../openings/opening.entity';
import { PUBLISHED } from '../jobs/jobs.service';
import type { MyApplication, MyData, SavedApplication } from './me.dto';
import type { ProfileDto } from './profile.dto';

/** What a person does with their own data. Every method gets the candidate of the account. */
@Injectable()
export class MeService {
  constructor(private readonly dataSource: DataSource) {}

  updateProfile(candidateId: string, profile: ProfileDto): Promise<Candidate> {
    return withLockedCandidate(this.dataSource, candidateId, (manager, candidate) =>
      manager.save(Candidate, { ...candidate, ...profile }),
    );
  }

  async applications(candidateId: string): Promise<MyApplication[]> {
    const applications = await this.dataSource.manager.find(Application, {
      where: { candidateId },
      relations: { opening: { company: true } },
      order: { createdAt: 'DESC', id: 'ASC' },
    });
    return applications.map(({ id, status, createdAt, updatedAt, opening }) => ({
      id,
      status,
      createdAt,
      updatedAt,
      job: { id: opening.id, title: opening.title, company: opening.company.name, city: opening.city },
    }));
  }

  apply(candidateId: string, openingId: string): Promise<SavedApplication> {
    return withLockedCandidate(this.dataSource, candidateId, async (manager) => {
      const opening = await manager.findOneBy(Opening, { id: openingId, ...PUBLISHED });
      if (opening === null) throw new NotFoundException('Esta vacante ya no está disponible.');
      const previous = await manager.findBy(Application, { candidateId, openingId });
      if (previous.some(isActive)) throw new ConflictException('Ya te postulaste a esta vacante.');
      const { id, status } = await manager.save(Application, {
        candidateId,
        openingId,
        status: 'submitted',
      });
      return { id, status };
    });
  }

  /** One conditional update: if the company decides at the same moment, only the first one counts. */
  async withdraw(candidateId: string, id: string): Promise<SavedApplication> {
    const { manager } = this.dataSource;
    // Someone else's application gets the same answer as one that does not exist.
    if (!(await manager.existsBy(Application, { id, candidateId }))) {
      throw new NotFoundException('No encontramos esa postulación.');
    }
    const status = 'withdrawn';
    const { affected } = await manager.update(
      Application,
      { id, candidateId, status: In(statusesBefore(status)) },
      { status },
    );
    if (affected !== 1) throw new ConflictException('Este proceso ya terminó.');
    return { id, status };
  }

  async data(user: User, candidateId: string): Promise<MyData> {
    return {
      email: user.email,
      consentedAt: user.consentedAt,
      profile: await this.dataSource.manager.findOneByOrFail(Candidate, { id: candidateId }),
      applications: await this.applications(candidateId),
    };
  }

  /** Deletes the account, the profile and the applications. Tokens stop working at once. */
  deleteAccount(userId: string, candidateId: string): Promise<void> {
    return withLockedCandidate(this.dataSource, candidateId, async (manager) => {
      await manager.delete(User, userId);
      await manager.delete(Application, { candidateId });
      await manager.delete(Candidate, candidateId);
    });
  }
}
