import { randomBytes } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { createConnection } from 'mysql2/promise';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { demoUsers } from '../src/auth/demo-users';
import { configureApp } from '../src/configure-app';
import { resetSampleData } from '../src/sample-data/reset-sample-data';

/** The real app on a real MySQL. Each Jest worker has its own database, so files run in parallel. */
export class TestApp {
  private constructor(
    private readonly app: NestExpressApplication,
    readonly dataSource: DataSource,
  ) {}

  /** Tokens by account: admin is Dana, c1 and c2 are companies, and k1 is Lucia, an applicant. */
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
    await testApp.dataSource.query(
      "DELETE FROM users WHERE consented_at IS NOT NULL OR company_id NOT IN ('c1', 'c2')",
    );
    await testApp.reset();
    for (const { email, companyId, candidateId, passwordVariable } of await demoUsers()) {
      const response = await testApp.logIn(email, process.env[passwordVariable]).expect(200);
      testApp.tokens[companyId ?? candidateId ?? 'admin'] = (response.body as { accessToken: string }).accessToken;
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

  /** Requests with one of those tokens. */
  as(id: string) {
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
}
