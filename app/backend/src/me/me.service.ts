import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Application, isActive } from '../applications/application.entity';
import { User } from '../auth/user.entity';
import { withLockedCandidate } from '../candidates/candidate-lock';
import { Candidate } from '../candidates/candidate.entity';
import { Opening } from '../openings/opening.entity';
import type { MyApplication, MyData } from './me.dto';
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
      relations: { opening: { client: true } },
      order: { createdAt: 'DESC', id: 'ASC' },
    });
    return applications.map(({ id, status, createdAt, updatedAt, opening }) => ({
      id,
      status,
      createdAt,
      updatedAt,
      job: { id: opening.id, title: opening.title, company: opening.client.name, city: opening.city },
    }));
  }

  /** Like a draft, it reserves nobody: a recruiter still has to accept it. */
  apply(candidateId: string, openingId: string): Promise<Pick<Application, 'id' | 'status'>> {
    return withLockedCandidate(this.dataSource, candidateId, async (manager) => {
      const opening = await manager.findOneBy(Opening, { id: openingId, status: 'open' });
      if (opening === null) throw new NotFoundException('Esta vacante ya no está disponible.');
      const previous = await manager.findBy(Application, { candidateId, openingId });
      if (previous.some(isActive)) throw new ConflictException('Ya te postulaste a esta vacante.');
      const { id, status } = await manager.save(Application, {
        candidateId,
        openingId,
        status: 'submitted',
        updatedById: null,
      });
      return { id, status };
    });
  }

  withdraw(candidateId: string, id: string): Promise<Pick<Application, 'id' | 'status'>> {
    return withLockedCandidate(this.dataSource, candidateId, async (manager) => {
      // Someone else's application gets the same answer as one that does not exist.
      const application = await manager.findOneBy(Application, { id, candidateId });
      if (application === null) throw new NotFoundException('No encontramos esa postulación.');
      if (!isActive(application)) throw new ConflictException('Esta postulación ya estaba cerrada.');
      await manager.update(Application, id, { status: 'withdrawn', updatedById: null });
      return { id, status: 'withdrawn' };
    });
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
