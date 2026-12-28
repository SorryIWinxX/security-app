import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { createConnection } from 'mysql2/promise';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import type { CandidateProfile } from '../src/candidates/candidates.dto';
import { configureApp } from '../src/configure-app';
import { resetSampleData } from '../src/sample-data/reset-sample-data';

const TEST_DATABASE =
  process.env.TEST_DATABASE_URL ?? 'mysql://root:root@localhost:3307/recruiting_test';

/** The real app on a real MySQL. Each Jest worker has its own database, so files run in parallel. */
export class TestApp {
  private constructor(
    private readonly app: INestApplication<Server>,
    readonly dataSource: DataSource,
  ) {}

  static async start(): Promise<TestApp> {
    const url = new URL(TEST_DATABASE);
    const name = `${url.pathname.slice(1)}_${process.env.JEST_WORKER_ID ?? '1'}`;
    url.pathname = '/';
    const connection = await createConnection(url.href);
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${name}\``);
    await connection.end();
    url.pathname = `/${name}`;
    // AppModule reads it when it starts, not when it is imported.
    process.env.DATABASE_URL = url.href;

    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    const app = module.createNestApplication<INestApplication<Server>>();
    configureApp(app);
    // Listen once: otherwise supertest opens a server per request and requests do not overlap.
    await app.listen(0);
    return new TestApp(app, app.get(DataSource));
  }

  reset(): Promise<void> {
    return resetSampleData(this.dataSource);
  }

  stop(): Promise<void> {
    return this.app.close();
  }

  get http() {
    return request(this.app.getHttpServer());
  }

  async profile(candidateId: string): Promise<CandidateProfile> {
    const response = await this.http.get(`/api/candidates?id=${candidateId}`).expect(200);
    return response.body as CandidateProfile;
  }

  async addBlock(candidateId: string, openingId: string) {
    const { openings } = await this.profile(candidateId);
    return openings.find(({ id }) => id === openingId)?.addBlock;
  }

  add(candidateId: string, openingId: string, recruiterId = 'r1') {
    return this.http
      .post('/api/applications')
      .set('X-Recruiter-Id', recruiterId)
      .send({ candidateId, openingId });
  }

  present(applicationId: string, recruiterId = 'r1') {
    return this.http
      .post(`/api/applications/${applicationId}/present`)
      .set('X-Recruiter-Id', recruiterId);
  }

  withdraw(applicationId: string, recruiterId = 'r1') {
    return this.http
      .post(`/api/applications/${applicationId}/withdraw`)
      .set('X-Recruiter-Id', recruiterId);
  }
}
