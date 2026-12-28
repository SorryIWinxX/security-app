import { TestApp } from './test-app';

let app: TestApp;

beforeAll(async () => {
  app = await TestApp.start();
});
beforeEach(() => app.reset());
afterAll(() => app.stop());

const idOf = (response: { body: unknown }): string => (response.body as { id: string }).id;

describe('cases from the brief', () => {
  it('1: adds Lucia Ferro to Customer Support Agent as a draft', async () => {
    expect(await app.addBlock('k1', 'o1')).toBeNull();
    await app.add('k1', 'o1').expect(201);
    const { applications } = await app.profile('k1');
    expect(applications).toMatchObject([
      { status: 'draft', openingId: 'o1', updatedBy: { name: 'Dana' } },
    ]);
  });

  it('2: blocks Tomas Quill for another client, but not for the same one', async () => {
    const expected = {
      code: 'RESERVED',
      message: 'Tomas Quill is reserved for Example Dental.',
      action: 'To free them, withdraw their presented application: Customer Support Agent.',
      applicationIds: ['a1'],
    };
    expect(await app.addBlock('k2', 'o3')).toEqual(expected);
    const response = await app.add('k2', 'o3').expect(409);
    expect(response.body).toEqual(expected);
    await app.add('k2', 'o2').expect(201);
  });

  it('3: frees Tomas Quill as soon as he is withdrawn', async () => {
    await app.withdraw('a1').expect(200);
    await app.add('k2', 'o3').expect(201);
  });

  it('4: adds Naledi Stone without a summary, but presents her only with one', async () => {
    const id = idOf(await app.add('k3', 'o4').expect(201));
    const blocked = await app.present(id).expect(409);
    expect(blocked.body).toMatchObject({ code: 'SUMMARY_MISSING' });
    await app.as().patch('/api/candidates/k3/summary').send({ summary: 'Fixes servers.' }).expect(200);
    await app.present(id).expect(200);
  });

  it('5: shows that Ivan Marsh already has a draft in Sales Representative', async () => {
    expect(await app.addBlock('k4', 'o3')).toMatchObject({
      code: 'ALREADY_ACTIVE',
      message: 'Ivan Marsh already has a draft here.',
    });
    await app.add('k4', 'o3').expect(409);
  });

  it('6: adds Carla Nube again after a withdrawal and keeps the history', async () => {
    await app.add('k5', 'o4').expect(201);
    const { applications } = await app.profile('k5');
    expect(applications.map(({ status }) => status)).toEqual(['draft', 'withdrawn']);
  });

  it.each(['k1', 'k2', 'k3', 'k4', 'k5', 'k6'])('7: blocks %s in Bookkeeper', async (candidate) => {
    expect(await app.addBlock(candidate, 'o5')).toMatchObject({ code: 'OPENING_CLOSED' });
    const response = await app.add(candidate, 'o5').expect(409);
    expect(response.body).toMatchObject({ code: 'OPENING_CLOSED' });
  });
});

describe('other rules on the server', () => {
  it('keeps the reservation until every presented application is withdrawn', async () => {
    const second = idOf(await app.add('k2', 'o2').expect(201));
    await app.present(second).expect(200);
    await app.withdraw('a1').expect(200);
    await app.add('k2', 'o3').expect(409);
    await app.withdraw(second).expect(200);
    await app.add('k2', 'o3').expect(201);
  });

  it('does not present or withdraw a withdrawn application', async () => {
    await app.present('a3').expect(409);
    await app.withdraw('a3').expect(409);
  });

  it('takes the recruiter from the token and ignores the old X-Recruiter-Id header', async () => {
    await app.as('r2').post('/api/applications/a4/present').set('X-Recruiter-Id', 'r1').expect(200);
    const { applications } = await app.profile('k6');
    expect(applications.find(({ id }) => id === 'a4')?.updatedBy).toMatchObject({ name: 'Omar' });
    await app.anonymous.post('/api/applications/a5/present').set('X-Recruiter-Id', 'r1').expect(401);
  });

  it('rejects unknown ids and an empty summary', async () => {
    await app.add('nobody', 'o1').expect(404);
    await app.add('k1', 'nothing').expect(404);
    await app.present('nothing').expect(404);
    await app.as().get('/api/candidates?id=nobody').expect(404);
    await app.as().get('/api/candidates?id=').expect(400);
    await app.as().patch('/api/candidates/k1/summary').send({ summary: '  ' }).expect(400);
  });
});

describe('candidate search', () => {
  it.each([
    ['tomas', ['Tomas Quill']],
    ['SQL', ['Carla Nube']],
    ['%', []],
    ['', ['Carla Nube', 'Ivan Marsh', 'Lucia Ferro', 'Naledi Stone', 'Peter Vale', 'Tomas Quill']],
  ])('%j finds %j', async (search, names) => {
    const response = await app.as().get('/api/candidates').query({ search }).expect(200);
    expect((response.body as { name: string }[]).map(({ name }) => name)).toEqual(names);
  });
});
