import type { AdminApplicant, AdminCompany, CompanyAccess } from '../src/admin/admin.dto';
import { TestApp } from './test-app';

let app: TestApp;
let next = 0;

beforeAll(async () => {
  app = await TestApp.start();
});
beforeEach(() => app.reset());
afterAll(() => app.stop());

/** Each company needs its own NIT and email. */
function newCompany(changes: object = {}) {
  next += 1;
  return {
    name: `Nueva ${String(next)}`,
    nit: `8000000${String(next).padStart(2, '0')}-1`,
    city: 'Pereira',
    description: '',
    email: `nueva${String(next)}@example.com`,
    ...changes,
  };
}

const create = (values: object) => app.as('admin').post('/api/admin/companies').send(values);

async function created(): Promise<CompanyAccess> {
  return (await create(newCompany()).expect(201)).body as CompanyAccess;
}

async function tokenOf(email: string, password: string): Promise<string> {
  const response = await app.logIn(email, password).expect(200);
  return (response.body as { accessToken: string }).accessToken;
}

describe('companies', () => {
  it('creates one that can only change its temporary password, and then work', async () => {
    const { id, email, temporaryPassword } = await created();
    const token = await tokenOf(email, temporaryPassword);
    const me = await app.withToken(token).get('/api/auth/me').expect(200);
    expect(me.body).toMatchObject({ role: 'company', company: { id }, mustChangePassword: true });
    await app.withToken(token).get('/api/company/openings').expect(403);

    const change = (currentPassword: string, password: string) =>
      app.withToken(token).post('/api/auth/password').send({ currentPassword, password });
    await change('wrong', 'a new long password').expect(403);
    await change(temporaryPassword, 'short').expect(400);
    await change(temporaryPassword, temporaryPassword).expect(400);
    const session = await change(temporaryPassword, 'a new long password').expect(200);

    await app.withToken(token).get('/api/auth/me').expect(401);
    const { accessToken } = session.body as { accessToken: string };
    await app.withToken(accessToken).get('/api/company/openings').expect(200);
    await app.logIn(email, temporaryPassword).expect(401);
  });

  it('refuses a repeated NIT or email, and leaves nothing half done', async () => {
    const nit = await create(newCompany({ nit: '900000001-1' })).expect(409);
    expect(nit.body).toMatchObject({ message: 'Ya hay una empresa con ese NIT.' });
    const email = await create(newCompany({ name: 'Huérfana', email: 'LUCIA@example.com' })).expect(409);
    expect(email.body).toMatchObject({ message: 'Ese correo ya tiene una cuenta.' });
    const found = await app.as('admin').get('/api/admin/companies').query({ search: 'Huérfana' }).expect(200);
    expect(found.body).toMatchObject({ items: [], total: 0 });
  });

  it.each<[string, object]>([
    ['a wrong NIT', { nit: '123' }],
    ['no name', { name: '' }],
    ['an email that is not one', { email: 'x' }],
    ['a role', { role: 'admin' }],
  ])('rejects %s', async (_name, changes) => {
    await create(newCompany(changes)).expect(400);
  });

  it('lists and edits them', async () => {
    const list = await app.as('admin').get('/api/admin/companies').query({ search: 'dental' }).expect(200);
    expect(list.body).toMatchObject({ total: 1, items: [{ id: 'c1', email: 'dental@example.com', openJobs: 2 }] });
    expect(JSON.stringify(list.body)).not.toContain('scrypt');
    const values = { name: 'Dental Sonrisa', nit: '900000001-1', city: 'Tunja', description: '' };
    await app.as('admin').put('/api/admin/companies/c1').send(values).expect(200);
    const saved = (await app.as('admin').get('/api/admin/companies/c1').expect(200)).body as AdminCompany;
    expect(saved).toMatchObject(values);
    await app.as('admin').put('/api/admin/companies/nothing').send(values).expect(404);
    await app.as('admin').get('/api/admin/companies/nothing').expect(404);
  });

  it('suspends one: no login, no session and no jobs, until it is active again', async () => {
    const setActive = (active: boolean) =>
      app.as('admin').patch('/api/admin/companies/c1/status').send({ active }).expect(200);
    await setActive(false);
    await app.as('c1').get('/api/company/openings').expect(401);
    await app.logIn('dental@example.com', process.env.DEMO_COMPANY_PASSWORD).expect(403);
    await app.logIn('dental@example.com', 'wrong').expect(401);
    await app.anonymous.get('/api/jobs/o1').expect(404);
    expect((await app.anonymous.get('/api/jobs').expect(200)).body).toMatchObject({ total: 9 });
    expect((await app.anonymous.get('/api/jobs?search=dental').expect(200)).body).toMatchObject({ total: 0 });
    await app.as('k1').post('/api/me/applications').send({ openingId: 'o1' }).expect(404);
    await setActive(true);
    await app.as('c1').get('/api/company/openings').expect(200);
    await app.anonymous.get('/api/jobs/o1').expect(200);
  });

  it('gives a new access, which ends the old one', async () => {
    const { id, email, temporaryPassword } = await created();
    const token = await tokenOf(email, temporaryPassword);
    const giveAccess = (companyId: string, address: string) =>
      app.as('admin').post(`/api/admin/companies/${companyId}/access`).send({ email: address });
    await giveAccess(id, 'lucia@example.com').expect(409);
    const access = (await giveAccess(id, `otra-${email}`).expect(201)).body as CompanyAccess;
    await app.withToken(token).get('/api/auth/me').expect(401);
    await app.logIn(email, temporaryPassword).expect(401);
    await tokenOf(access.email, access.temporaryPassword);
    await giveAccess('nothing', 'nadie@example.com').expect(404);
  });

  it('creates the first access of a company that had none', async () => {
    const response = await app
      .as('admin')
      .post('/api/admin/companies/c6/access')
      .send({ email: 'clinica@example.com' })
      .expect(201);
    const { email, temporaryPassword } = response.body as CompanyAccess;
    await tokenOf(email, temporaryPassword);
  });
});

it('closes and reopens the opening of any company', async () => {
  const setStatus = (id: string, status: string) =>
    app.as('admin').patch(`/api/admin/openings/${id}/status`).send({ status });
  await setStatus('o3', 'closed').expect(200);
  await app.anonymous.get('/api/jobs/o3').expect(404);
  await setStatus('o3', 'open').expect(200);
  await setStatus('nothing', 'closed').expect(404);
  const list = await app.as('admin').get('/api/admin/openings').query({ search: 'techos' }).expect(200);
  expect(list.body).toMatchObject({ total: 2, items: [{ id: 'o3', company: 'Techos Ejemplo' }, { id: 'o5' }] });
});

it('suspends an applicant, but never an admin or a company', async () => {
  const list = await app.as('admin').get('/api/admin/applicants').query({ search: 'lucia' }).expect(200);
  const [lucia] = (list.body as { items: AdminApplicant[] }).items;
  expect(lucia).toEqual({
    id: expect.any(String) as string,
    name: 'Lucia Ferro',
    email: 'lucia@example.com',
    city: 'Bogotá',
    active: true,
  });
  const setActive = (id: string, active: boolean) =>
    app.as('admin').patch(`/api/admin/applicants/${id}/status`).send({ active });
  await setActive(lucia?.id ?? '', false).expect(200);
  await app.as('k1').get('/api/auth/me').expect(401);
  await setActive(lucia?.id ?? '', true).expect(200);
  await app.as('k1').get('/api/auth/me').expect(200);

  for (const account of ['admin', 'c1']) {
    const me = await app.as(account).get('/api/auth/me').expect(200);
    await setActive((me.body as { id: string }).id, false).expect(404);
  }
});

it('restores a demo account that was deleted', async () => {
  await app.as('k1').delete('/api/me').send({ password: process.env.DEMO_CANDIDATE_PASSWORD }).expect(204);
  await app.as('admin').post('/api/sample-data/reset').expect(204);
  await app.logIn('lucia@example.com', process.env.DEMO_CANDIDATE_PASSWORD).expect(200);
});
