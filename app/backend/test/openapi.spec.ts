import { TestApp } from './test-app';

let app: TestApp;

beforeAll(async () => {
  app = await TestApp.start();
});
afterAll(() => app.stop());

it('documents every endpoint and the answer of a blocked action', async () => {
  const response = await app.anonymous.get('/api/docs-json').expect(200);
  const { paths } = response.body as { paths: Record<string, object> };

  expect(Object.keys(paths).sort()).toEqual([
    '/api/applications',
    '/api/applications/{id}/accept',
    '/api/applications/{id}/present',
    '/api/applications/{id}/reject',
    '/api/applications/{id}/withdraw',
    '/api/auth/login',
    '/api/auth/me',
    '/api/auth/signup',
    '/api/candidates',
    '/api/candidates/{id}/summary',
    '/api/health',
    '/api/jobs',
    '/api/jobs/cities',
    '/api/jobs/{id}',
    '/api/me',
    '/api/me/applications',
    '/api/me/applications/{id}/withdraw',
    '/api/me/data',
    '/api/me/profile',
    '/api/recruiters',
    '/api/sample-data/reset',
  ]);
  expect(paths['/api/applications']).toMatchObject({
    post: {
      responses: {
        201: { content: { 'application/json': { schema: { $ref: '#/components/schemas/SavedApplication' } } } },
        409: { content: { 'application/json': { schema: { $ref: '#/components/schemas/Block' } } } },
      },
    },
  });
});

it('serves Swagger UI', async () => {
  await app.anonymous.get('/api/docs').expect(200).expect('Content-Type', /html/);
});
