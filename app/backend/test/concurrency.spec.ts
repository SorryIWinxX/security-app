import { TestApp } from './test-app';

const ROUNDS = Array.from({ length: 15 }, (_, index) => index + 1);

let app: TestApp;

beforeAll(async () => {
  app = await TestApp.start();
});
beforeEach(() => app.reset());
afterAll(() => app.stop());

// Repeated because a race that is lost only sometimes would pass a single try.
describe('two recruiters at the same moment', () => {
  it.each(ROUNDS)('8: presents Peter Vale to one client only (round %i)', async () => {
    const responses = await Promise.all([app.present('a4', 'r1'), app.present('a5', 'r2')]);

    expect(responses.map(({ status }) => status).sort()).toEqual([200, 409]);
    const loser = responses.find(({ status }) => status === 409);
    expect(loser?.body).toMatchObject({ code: 'RESERVED' });
    const { applications } = await app.profile('k6');
    expect(applications.filter(({ status }) => status === 'presented')).toHaveLength(1);
  });

  it.each(ROUNDS)('adds Lucia Ferro once (round %i)', async () => {
    const responses = await Promise.all([app.add('k1', 'o1', 'r1'), app.add('k1', 'o1', 'r2')]);

    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect((await app.profile('k1')).applications).toHaveLength(1);
  });
});

it('the database itself refuses a second active application', async () => {
  const insert = `INSERT INTO applications (id, candidate_id, opening_id, status) VALUES (?, 'k4', 'o3', ?)`;
  await app.dataSource.query(insert, ['w1', 'withdrawn']);
  await app.dataSource.query(insert, ['w2', 'withdrawn']);
  await expect(app.dataSource.query(insert, ['d2', 'draft'])).rejects.toMatchObject({
    code: 'ER_DUP_ENTRY',
  });
});
