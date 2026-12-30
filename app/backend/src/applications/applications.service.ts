import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { withLockedCandidate } from '../candidates/candidate-lock';
import type { Candidate } from '../candidates/candidate.entity';
import { Opening } from '../openings/opening.entity';
import { checkAccept, checkAdd, checkPresent, checkReject, checkWithdraw } from './application-rules';
import { Application, type ApplicationStatus } from './application.entity';
import type { SavedApplication } from './applications.dto';
import type { Block } from './block';

type Check = (
  candidate: Candidate,
  application: Application,
  applications: readonly Application[],
) => Block | null;

@Injectable()
export class ApplicationsService {
  constructor(private readonly dataSource: DataSource) {}

  add(candidateId: string, openingId: string, recruiterId: string): Promise<SavedApplication> {
    return withLockedCandidate(this.dataSource, candidateId, async (manager, candidate) => {
      const opening = await manager.findOneBy(Opening, { id: openingId });
      if (opening === null) throw new NotFoundException('No encontramos esa vacante.');
      rejectIfBlocked(checkAdd(candidate, opening, await applicationsOf(manager, candidateId)));
      const { id, status } = await manager.save(Application, {
        candidateId,
        openingId,
        status: 'draft',
        updatedById: recruiterId,
      });
      return { id, status };
    });
  }

  accept(id: string, recruiterId: string): Promise<SavedApplication> {
    return this.changeStatus(id, 'draft', recruiterId, checkAccept);
  }

  reject(id: string, recruiterId: string): Promise<SavedApplication> {
    return this.changeStatus(id, 'rejected', recruiterId, (_candidate, application) =>
      checkReject(application),
    );
  }

  present(id: string, recruiterId: string): Promise<SavedApplication> {
    return this.changeStatus(id, 'presented', recruiterId, checkPresent);
  }

  withdraw(id: string, recruiterId: string): Promise<SavedApplication> {
    return this.changeStatus(id, 'withdrawn', recruiterId, (_candidate, application) =>
      checkWithdraw(application),
    );
  }

  /**
   * Moves an application to another status if the rule allows it. The first read only finds
   * whom to lock; the decision uses the rows read again after the lock.
   *
   * @param id Application.
   * @param status New status.
   * @param recruiterId Recruiter who acts.
   * @param check Rule that must allow the change.
   * @returns The saved application.
   *
   * @author Daniel Fernando La Rotta Peña
   * @version 2026-12-25
   * @since 1.0.0
   */
  private async changeStatus(
    id: string,
    status: ApplicationStatus,
    recruiterId: string,
    check: Check,
  ): Promise<SavedApplication> {
    const found = await this.dataSource.manager.findOneBy(Application, { id });
    if (found === null) throw new NotFoundException('No encontramos esa postulación.');
    return withLockedCandidate(this.dataSource, found.candidateId, async (manager, candidate) => {
      const applications = await applicationsOf(manager, candidate.id);
      const application = applications.find((item) => item.id === id);
      if (application === undefined) throw new NotFoundException('No encontramos esa postulación.');
      rejectIfBlocked(check(candidate, application, applications));
      await manager.update(Application, id, { status, updatedById: recruiterId });
      return { id, status };
    });
  }
}

function applicationsOf(manager: EntityManager, candidateId: string): Promise<Application[]> {
  return manager.find(Application, {
    where: { candidateId },
    relations: { opening: { client: true } },
  });
}

function rejectIfBlocked(block: Block | null): void {
  if (block !== null) throw new ConflictException(block);
}
