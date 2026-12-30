import { randomBytes } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { createConnection } from 'mysql2/promise';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { demoUsers } from '../src/auth/demo-users';
import type { CandidateProfile } from '../src/candidates/candidates.dto';
import { configureApp } from '../src/configure-app';
import { resetSampleData } from '../src/sample-data/reset-sample-data';

/** The real app on a real MySQL. Each Jest worker has its own database, so files run in parallel. */
export class TestApp {
  private constructor(
    private readonly app: NestExpressApplication,
    readonly dataSource: DataSource,
  ) {}

  /** Tokens by person: r1 is Dana, an admin; r2 is Omar, a recruiter; k1 is Lucia, an applicant. */
  readonly tokens: Record<string, string> = {};

  static async start(): Promise<TestApp> {
    if (!process.env.TEST_DATABASE_URL) throw new Error('TEST_DATABASE_URL is not set.');
    const url = new URL(process.env.TEST_DATABASE_URL);
    const name = `${url.pathname.slice(1)}_${process.env.JEST_WORKER_ID ?? '1'}`;
    url.pathname = '/';
    const connection = await createConnection(url.href);
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${name}\``);
    await connection.end();
    url.pathname = `/${name}`;
    // AppModule reads it when it starts, not when it is imported.
    process.env.DATABASE_URL = url.href;
    process.env.JWT_SECRET ??= randomBytes(32).toString('hex');
    for (const { passwordVariable } of await demoUsers()) {
      process.env[passwordVariable] ??= randomBytes(12).toString('hex');
    }

    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    const app = module.createNestApplication<NestExpressApplication>();
    configureApp(app);
    // Listen once: otherwise supertest opens a server per request and requests do not overlap.
    await app.listen(0);
    const testApp = new TestApp(app, app.get(DataSource));
    // The database stays between runs, and accounts survive a reset: drop the ones that signed up.
    await testApp.dataSource.query('DELETE FROM users WHERE consented_at IS NOT NULL');
    await testApp.reset();
    for (const { email, recruiterId, candidateId, passwordVariable } of await demoUsers()) {
      const response = await testApp.logIn(email, process.env[passwordVariable]).expect(200);
      testApp.tokens[recruiterId ?? candidateId ?? ''] = (response.body as { accessToken: string }).accessToken;
    }
    return testApp;
  }

  reset(): Promise<void> {
    return resetSampleData(this.dataSource);
  }

  stop(): Promise<void> {
    return this.app.close();
  }

  /** Requests without a token. */
  get anonymous() {
    return request(this.app.getHttpServer());
  }

  /** Requests as a person; Dana, who is an admin, unless another one is given. */
  as(id = 'r1') {
    return this.withToken(this.tokens[id] ?? '');
  }

  withToken(token: string) {
    return request.agent(this.app.getHttpServer()).set('Authorization', `Bearer ${token}`);
  }

  logIn(email: string, password: unknown) {
    return this.anonymous.post('/api/auth/login').send({ email, password });
  }

  signUp(changes: object = {}) {
    return this.anonymous.post('/api/auth/signup').send({
      email: 'nora@example.com',
      password: 'a long password',
      name: 'Nora Prueba',
      role: 'Auxiliar contable',
      city: 'Cali',
      acceptsDataPolicy: true,
      ...changes,
    });
  }

  async profile(candidateId: string): Promise<CandidateProfile> {
    const response = await this.as().get(`/api/candidates?id=${candidateId}`).expect(200);
    return response.body as CandidateProfile;
  }

  async addBlock(candidateId: string, openingId: string) {
    const { openings } = await this.profile(candidateId);
    return openings.find(({ id }) => id === openingId)?.addBlock;
  }

  add(candidateId: string, openingId: string, recruiterId = 'r1') {
    return this.as(recruiterId).post('/api/applications').send({ candidateId, openingId });
  }

  present(applicationId: string, recruiterId = 'r1') {
    return this.as(recruiterId).post(`/api/applications/${applicationId}/present`);
  }

  withdraw(applicationId: string, recruiterId = 'r1') {
    return this.as(recruiterId).post(`/api/applications/${applicationId}/withdraw`);
  }
}
