import { NotFoundException } from '@nestjs/common';
import type { DataSource, EntityManager } from 'typeorm';
import { Candidate } from './candidate.entity';

/**
 * Runs a write while holding the candidate's row, so writes about one candidate happen one at a
 * time. A second recruiter waits here and then reads what the first one saved. READ COMMITTED
 * makes every read after the lock see the latest committed data.
 *
 * @param dataSource Connection pool.
 * @param candidateId Candidate to lock.
 * @param work What to do inside the transaction.
 * @returns The result of `work`, once committed.
 *
 * @author Daniel Fernando La Rotta Peña
 * @version 2026-12-25
 * @since 1.0.0
 */
export function withLockedCandidate<T>(
  dataSource: DataSource,
  candidateId: string,
  work: (manager: EntityManager, candidate: Candidate) => Promise<T>,
): Promise<T> {
  return dataSource.transaction('READ COMMITTED', async (manager) => {
    const candidate = await manager.findOne(Candidate, {
      where: { id: candidateId },
      lock: { mode: 'pessimistic_write' },
    });
    if (candidate === null) throw new NotFoundException('No encontramos a esa persona.');
    return work(manager, candidate);
  });
}
