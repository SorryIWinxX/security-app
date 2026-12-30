import { TestApp } from './test-app';

let app: TestApp;

beforeAll(async () => {
  app = await TestApp.start();
});
afterAll(() => app.stop());

it('documents every endpoint', async () => {
  const response = await app.anonymous.get('/api/docs-json').expect(200);
  const { paths } = response.body as { paths: Record<string, object> };

  expect(Object.keys(paths).sort()).toEqual([
    '/api/admin/applicants',
    '/api/admin/applicants/{id}/status',
    '/api/admin/companies',
    '/api/admin/companies/{id}',
    '/api/admin/companies/{id}/access',
    '/api/admin/companies/{id}/status',
    '/api/admin/openings',
    '/api/admin/openings/{id}/status',
    '/api/auth/login',
    '/api/auth/me',
    '/api/auth/password',
    '/api/auth/signup',
    '/api/company/applications/{id}',
    '/api/company/openings',
    '/api/company/openings/{id}',
    '/api/company/openings/{id}/status',
    '/api/company/profile',
    '/api/health',
    '/api/jobs',
    '/api/jobs/cities',
    '/api/jobs/{id}',
    '/api/me',
    '/api/me/applications',
    '/api/me/applications/{id}/withdraw',
    '/api/me/data',
    '/api/me/profile',
    '/api/sample-data/reset',
  ]);
});

it('serves Swagger UI', async () => {
  await app.anonymous.get('/api/docs').expect(200).expect('Content-Type', /html/);
});
