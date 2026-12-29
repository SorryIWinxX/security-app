import type { MigrationInterface, QueryRunner } from 'typeorm';
import { runSqlFile } from './run-sql-file';

export class Users1798416000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await runSqlFile(queryRunner, 'users.sql');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE users');
  }
}
