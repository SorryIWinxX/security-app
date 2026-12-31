import type { MigrationInterface, QueryRunner } from 'typeorm';
import { runSqlFile } from './run-sql-file';

export class Portal1798588800000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await runSqlFile(queryRunner, 'portal.sql');
  }

  /** Going back would delete the applicants' accounts and applications, so it has to be a restore. */
  down(): Promise<void> {
    return Promise.reject(new Error('This migration cannot be undone: restore a backup.'));
  }
}
