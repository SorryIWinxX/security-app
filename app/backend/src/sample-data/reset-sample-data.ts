import type { DataSource } from 'typeorm';
import { Candidate } from '../candidates/candidate.entity';
import { runSqlFile } from '../database/run-sql-file';

/**
 * Replaces the openings and applications with the sample data in one transaction. It locks the candidates first,
 * in the same order as any other write, so a reset cannot deadlock with an applicant's action.
 *
 * @param dataSource Database to reset.
 *
 * @author Daniel Fernando La Rotta Peña
 * @version 2026-12-25
 * @since 1.0.0
 */
export async function resetSampleData(dataSource: DataSource): Promise<void> {
  await dataSource.transaction('READ COMMITTED', async (manager) => {
    await manager.find(Candidate, { lock: { mode: 'pessimistic_write' } });
    await runSqlFile(manager, 'sample-data.sql');
  });
}
