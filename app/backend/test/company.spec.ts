import type { OpeningWithApplications, OwnOpening } from '../src/company-area/company-area.dto';
import type { MyApplication } from '../src/me/me.dto';
import { TestApp } from './test-app';

let app: TestApp;

beforeAll(async () => {
  app = await TestApp.start();
});
beforeEach(() => app.reset());
afterAll(() => app.stop());

const OPENING = {
  title: 'Higienista oral',
  city: 'Bogotá',
  workMode: 'onsite',
  contract: 'indefinite',
  salaryMin: 2000000,
  salaryMax: 2500000,
  description: 'Realiza limpiezas y acompaña al odontólogo.',
};

const idOf = (response: { body: unknown }): string => (response.body as { id: string }).id;

const decide = (company: string, id: string, status: string) =>
  app.as(company).patch(`/api/company/applications/${id}`).send({ status });

async function received(company: string, openingId: string): Promise<OpeningWithApplications> {
  const response = await app.as(company).get(`/api/company/openings/${openingId}`).expect(200);
  return response.body as OpeningWithApplications;
}

async function apply(openingId: string): Promise<string> {
  return idOf(await app.as('k1').post('/api/me/applications').send({ openingId }).expect(201));
}

const withdraw = (id: string) => app.as('k1').post(`/api/me/applications/${id}/withdraw`);

describe('own openings', () => {
  it('lists only its own, with how many people applied', async () => {
    const response = await app.as('c1').get('/api/company/openings').expect(200);
    const openings = response.body as OwnOpening[];
    expect(openings.map(({ id, applications, submitted }) => [id, applications, submitted])).toEqual([
      ['o1', 2, 1],
      ['o2', 0, 0],
    ]);
  });

  it('publishes, edits, closes and reopens one', async () => {
    const id = idOf(await app.as('c1').post('/api/company/openings').send(OPENING).expect(201));
    const job = await app.anonymous.get(`/api/jobs/${id}`).expect(200);
    expect(job.body).toMatchObject({ title: 'Higienista oral', company: 'Dental Ejemplo' });

    const changes = { ...OPENING, title: 'Higienista', salaryMin: null, salaryMax: null };
    await app.as('c1').put(`/api/company/openings/${id}`).send(changes).expect(200);
    expect((await app.anonymous.get(`/api/jobs/${id}`).expect(200)).body).toMatchObject({
      title: 'Higienista',
      salaryMin: null,
    });

    const setStatus = (status: string) =>
      app.as('c1').patch(`/api/company/openings/${id}/status`).send({ status }).expect(200);
    await setStatus('closed');
    await app.anonymous.get(`/api/jobs/${id}`).expect(404);
    await setStatus('open');
    await app.anonymous.get(`/api/jobs/${id}`).expect(200);
  });

  it.each<[string, object]>([
    ['another company', { companyId: 'c2' }],
    ['no title', { title: ' ' }],
    ['an unknown contract', { contract: 'slavery' }],
    ['a salary range upside down', { salaryMin: 3000000 }],
    ['a negative salary', { salaryMin: -1 }],
    ['a short description', { description: 'Corto' }],
  ])('rejects %s', async (_name, changes) => {
    await app.as('c1').post('/api/company/openings').send({ ...OPENING, ...changes }).expect(400);
  });
});

describe('what a company cannot do', () => {
  it('reach the openings and applications of another one', async () => {
    await app.as('c2').get('/api/company/openings/o1').expect(404);
    await app.as('c2').put('/api/company/openings/o1').send(OPENING).expect(404);
    await app.as('c2').patch('/api/company/openings/o1/status').send({ status: 'closed' }).expect(404);
    await decide('c2', 'a4', 'in_process').expect(404);
    expect((await received('c1', 'o1')).opening).toMatchObject({ status: 'open' });
    expect((await received('c1', 'o1')).applications.find(({ id }) => id === 'a4')?.status).toBe('submitted');
  });

  it.each<['get' | 'post' | 'patch', string]>([
    ['get', '/api/admin/companies'],
    ['post', '/api/admin/companies'],
    ['patch', '/api/admin/companies/c1/status'],
    ['get', '/api/admin/applicants'],
    ['get', '/api/admin/openings'],
    ['post', '/api/sample-data/reset'],
  ])('%s %s', async (method, path) => {
    await app.as('c1')[method](path).expect(403);
  });

  it('change its own name, NIT or status', async () => {
    const profile = { city: 'Bogotá', description: 'Odontología.' };
    for (const extra of [{ name: 'Banco' }, { nit: '900000009-9' }, { active: true }]) {
      await app.as('c1').put('/api/company/profile').send({ ...profile, ...extra }).expect(400);
    }
    const saved = await app.as('c1').put('/api/company/profile').send(profile).expect(200);
    expect(saved.body).toMatchObject({ name: 'Dental Ejemplo', description: 'Odontología.' });
  });
});

describe('received applications', () => {
  it('shows who applied with how to reach them, and nothing internal', async () => {
    const id = await apply('o1');
    const { applications } = await received('c1', 'o1');
    const lucia = applications.find((application) => application.id === id);
    expect(lucia).toEqual({
      id,
      status: 'submitted',
      createdAt: expect.any(String) as string,
      applicant: {
        name: 'Lucia Ferro',
        role: 'Servicio al cliente',
        city: 'Bogotá',
        summary: 'Seis años de atención por teléfono y chat.',
        email: 'lucia@example.com',
      },
    });
  });

  it('goes on to hired, and the person follows it', async () => {
    const id = await apply('o1');
    await decide('c1', id, 'hired').expect(409);
    await decide('c1', id, 'in_process').expect(200);
    await decide('c1', id, 'hired').expect(200);
    await decide('c1', id, 'rejected').expect(409);
    await withdraw(id).expect(409);
    const mine = await app.as('k1').get('/api/me/applications').expect(200);
    expect((mine.body as MyApplication[])[0]).toMatchObject({ id, status: 'hired' });
  });

  it('stops showing a person who withdrew', async () => {
    const id = await apply('o1');
    await withdraw(id).expect(200);
    expect((await received('c1', 'o1')).applications.map((item) => item.id)).not.toContain(id);
    await decide('c1', id, 'in_process').expect(409);
  });

  it.each(['submitted', 'withdrawn', 'other'])('cannot set %s', async (status) => {
    await decide('c1', 'a4', status).expect(400);
  });
});

// Repeated because a race that is lost only sometimes would pass a single try.
it.each(Array.from({ length: 10 }, (_, index) => index + 1))(
  'keeps one result when both sides decide at once (round %i)',
  async () => {
    const id = await apply('o1');
    const both = await Promise.all([decide('c1', id, 'rejected'), withdraw(id)]);
    expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
  },
);
