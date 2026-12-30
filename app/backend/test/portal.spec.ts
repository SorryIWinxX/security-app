import { SIGN_UPS_PER_IP } from '../src/auth/login-throttle';
import type { Job, JobPage } from '../src/jobs/jobs.dto';
import type { MyApplication } from '../src/me/me.dto';
import { TestApp } from './test-app';

let app: TestApp;
/** Another applicant, who signs up once for the whole file. */
let nora: string;
let noraId: string;

const idOf = (response: { body: unknown }): string => (response.body as { id: string }).id;

async function candidateIdOf(token: string): Promise<string> {
  const me = await app.withToken(token).get('/api/auth/me').expect(200);
  return (me.body as { candidate: { id: string } }).candidate.id;
}

const apply = (token: string, openingId: string) =>
  app.withToken(token).post('/api/me/applications').send({ openingId });

async function applicationsOf(token: string): Promise<MyApplication[]> {
  const response = await app.withToken(token).get('/api/me/applications').expect(200);
  return response.body as MyApplication[];
}

beforeAll(async () => {
  app = await TestApp.start();
  const response = await app.signUp().expect(201);
  nora = (response.body as { accessToken: string }).accessToken;
  noraId = await candidateIdOf(nora);
});
beforeEach(() => app.reset());
afterAll(() => app.stop());

describe('job board', () => {
  const search = async (query: object): Promise<JobPage> =>
    (await app.anonymous.get('/api/jobs').query(query).expect(200)).body as JobPage;

  it('shows only open jobs, newest first, without internal data', async () => {
    const { items, total } = await search({});
    expect(total).toBe(11);
    expect(items).toHaveLength(10);
    expect(items[0]).toMatchObject({ id: 'o6', company: 'Transportes Ejemplo', city: 'Cali' });
    expect(items[0]).not.toHaveProperty('status');
    expect(items[0]).not.toHaveProperty('client');
    expect((await search({ page: 2 })).items).toHaveLength(1);
  });

  it.each([
    [{ search: 'LOGISTICA' }, ['o7']],
    [{ search: 'clinica' }, ['o10', 'o11']],
    [{ city: 'medellin' }, ['o12', 'o3']],
    [{ workMode: 'remote' }, ['o4', 'o12']],
    [{ workMode: 'remote', city: 'Bogotá' }, ['o4']],
    [{ contract: 'apprenticeship' }, ['o9']],
    [{ search: '%' }, []],
    [{ search: 'Asistente de contabilidad' }, []],
  ])('%j finds %j', async (query, ids) => {
    expect((await search(query)).items.map(({ id }) => id)).toEqual(ids);
  });

  it.each([{ workMode: 'moon' }, { page: 0 }, { page: 'x' }, { status: 'closed' }])(
    'rejects %j',
    async (query) => {
      await app.anonymous.get('/api/jobs').query(query).expect(400);
    },
  );

  it('opens one job, but not a closed one', async () => {
    const job = (await app.anonymous.get('/api/jobs/o1').expect(200)).body as Job;
    expect(job).toMatchObject({ title: 'Agente de servicio al cliente', salaryMin: 2200000 });
    await app.anonymous.get('/api/jobs/o5').expect(404);
  });

  it('counts the open jobs of each city', async () => {
    const cities = await app.anonymous.get('/api/jobs/cities').expect(200);
    expect(cities.body).toContainEqual({ city: 'Medellín', jobs: 2 });
  });
});

describe('sign up', () => {
  it.each<[string, object]>([
    ['a role of staff', { userRole: 'admin' }],
    ['an account of a recruiter', { recruiterId: 'r1' }],
    ['the profile of someone else', { candidateId: 'k2' }],
    ['no consent', { acceptsDataPolicy: false }],
    ['a short password', { password: 'short' }],
    ['no name', { name: '  ' }],
  ])('rejects %s', async (_name, changes) => {
    await app.signUp({ email: 'other@example.com', ...changes }).expect(400);
    const saved: unknown = await app.dataSource.query(
      "SELECT id FROM users WHERE email = 'other@example.com'",
    );
    expect(saved).toEqual([]);
  });

  it('always creates a candidate: `role` is the job they look for', async () => {
    const response = await app.signUp({ email: 'mallory@example.com', role: 'admin' }).expect(201);
    const token = (response.body as { accessToken: string }).accessToken;
    const me = await app.withToken(token).get('/api/auth/me').expect(200);
    expect(me.body).toMatchObject({ role: 'candidate', recruiter: null, candidate: { role: 'admin' } });
    await app.withToken(token).post('/api/sample-data/reset').expect(403);
  });

  it('rejects an email that has an account, and leaves no orphan profile', async () => {
    await app.signUp({ email: 'NORA@example.com', name: 'Copia' }).expect(409);
    const found = await app.as().get('/api/candidates?search=Copia').expect(200);
    expect(found.body).toEqual([]);
  });

  it('creates one account when two requests arrive at once', async () => {
    const both = await Promise.all([1, 2].map(() => app.signUp({ email: 'twice@example.com' })));
    expect(both.map(({ status }) => status).sort()).toEqual([201, 409]);
  });
});

describe('what an applicant cannot do', () => {
  it.each<['get' | 'post' | 'patch', string]>([
    ['get', '/api/candidates'],
    ['get', '/api/candidates?id=k2'],
    ['patch', '/api/candidates/k1/summary'],
    ['get', '/api/recruiters'],
    ['post', '/api/applications'],
    ['post', '/api/applications/a2/accept'],
    ['post', '/api/applications/a2/reject'],
    ['post', '/api/applications/a2/present'],
    ['post', '/api/applications/a2/withdraw'],
    ['post', '/api/sample-data/reset'],
  ])('%s %s', async (method, path) => {
    await app.withToken(nora)[method](path).expect(403);
  });

  it('see or withdraw the application of someone else', async () => {
    const id = idOf(await apply(app.tokens.k1 ?? '', 'o6').expect(201));
    expect(await applicationsOf(nora)).toEqual([]);
    await app.withToken(nora).post(`/api/me/applications/${id}/withdraw`).expect(404);
    expect(await applicationsOf(app.tokens.k1 ?? '')).toMatchObject([{ id, status: 'submitted' }]);
  });

  it('choose whose profile to edit', async () => {
    const profile = { name: 'Nora', role: 'Contadora', city: 'Cali', summary: '' };
    await app.withToken(nora).put('/api/me/profile').send({ ...profile, id: 'k2' }).expect(400);
    await app.withToken(nora).put('/api/me/profile').send(profile).expect(200);
    expect((await app.profile('k2')).candidate.name).toBe('Tomas Quill');
    expect((await app.profile(noraId)).candidate).toMatchObject({ id: noraId, role: 'Contadora' });
  });
});

it('keeps the applicant area away from staff', async () => {
  await app.as('r1').get('/api/me/applications').expect(403);
  await app.as('r2').get('/api/me/data').expect(403);
});

describe('applications', () => {
  it('goes from the applicant to the client, and the applicant follows it', async () => {
    const id = idOf(await apply(nora, 'o11').expect(201));
    await apply(nora, 'o11').expect(409);
    await app.present(id, 'r2').expect(409);
    await app.as('r2').post(`/api/applications/${id}/accept`).expect(200);
    await app.as('r2').post(`/api/applications/${id}/accept`).expect(409);
    await app.as('r2').patch(`/api/candidates/${noraId}/summary`).send({ summary: 'Contable.' }).expect(200);
    await app.present(id, 'r2').expect(200);
    const [mine] = await applicationsOf(nora);
    expect(mine).toMatchObject({ id, status: 'presented', job: { id: 'o11', company: 'Clínica Ejemplo' } });
    expect(JSON.stringify(mine)).not.toContain('Omar');
  });

  it('lets a rejected or withdrawn person apply again', async () => {
    const first = idOf(await apply(nora, 'o8').expect(201));
    await app.as('r2').post(`/api/applications/${first}/reject`).expect(200);
    await app.withToken(nora).post(`/api/me/applications/${first}/withdraw`).expect(409);
    const second = idOf(await apply(nora, 'o8').expect(201));
    await app.withToken(nora).post(`/api/me/applications/${second}/withdraw`).expect(200);
    await apply(nora, 'o8').expect(201);
  });

  it('does not accept a closed or unknown job', async () => {
    await apply(nora, 'o5').expect(404);
    await apply(nora, 'nothing').expect(404);
  });

  it('saves one application when the button is pressed twice', async () => {
    const both = await Promise.all([apply(nora, 'o7'), apply(nora, 'o7')]);
    expect(both.map(({ status }) => status).sort()).toEqual([201, 409]);
  });
});

describe('own data (Ley 1581)', () => {
  it('gives a copy, without the password hash', async () => {
    await apply(nora, 'o1').expect(201);
    const response = await app.withToken(nora).get('/api/me/data').expect(200);
    const body: unknown = response.body;
    expect(body).toMatchObject({
      email: 'nora@example.com',
      consentedAt: expect.any(String) as string,
      profile: { id: noraId },
      applications: [{ status: 'submitted' }],
    });
    expect(JSON.stringify(body)).not.toContain('scrypt');
  });

  it('deletes everything, only with the password, and the token stops working', async () => {
    const response = await app.signUp({ email: 'leaving@example.com' }).expect(201);
    const token = (response.body as { accessToken: string }).accessToken;
    const id = await candidateIdOf(token);
    await apply(token, 'o1').expect(201);
    await app.withToken(token).delete('/api/me').send({ password: 'wrong' }).expect(403);
    await app.withToken(token).delete('/api/me').send({ password: 'a long password' }).expect(204);
    await app.withToken(token).get('/api/auth/me').expect(401);
    await app.logIn('leaving@example.com', 'a long password').expect(401);
    await app.as().get(`/api/candidates?id=${id}`).expect(404);
    const left: unknown = await app.dataSource.query('SELECT id FROM applications WHERE candidate_id = ?', [id]);
    expect(left).toEqual([]);
  });
});

it('keeps the accounts of applicants after a reset of the sample data', async () => {
  await app.as('r1').post('/api/sample-data/reset').expect(204);
  expect(await candidateIdOf(nora)).toBe(noraId);
  expect(await candidateIdOf(app.tokens.k1 ?? '')).toBe('k1');
});

// The last one: it uses up the sign ups of this address.
it('limits the accounts from one address', async () => {
  const statuses: number[] = [];
  for (let index = 0; index <= SIGN_UPS_PER_IP; index += 1) {
    statuses.push((await app.signUp({ email: 'nora@example.com' })).status);
  }
  expect(statuses.at(-1)).toBe(429);
});
