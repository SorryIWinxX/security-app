import type { MigrationInterface, QueryRunner } from 'typeorm';
import { runSqlFile } from './run-sql-file';

export class Companies1798675200000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await runSqlFile(queryRunner, 'companies.sql');
  }

  /** The recruiters and who changed each application are gone, so going back has to be a restore. */
  down(): Promise<void> {
    return Promise.reject(new Error('This migration cannot be undone: restore a backup.'));
  }
}
