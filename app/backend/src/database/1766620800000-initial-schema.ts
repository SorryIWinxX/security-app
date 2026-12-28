import type { MigrationInterface, QueryRunner } from 'typeorm';
import { runSqlFile } from './run-sql-file';

export class InitialSchema1766620800000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await runSqlFile(queryRunner, 'schema.sql');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE applications, candidates, openings, clients, recruiters');
  }
}
