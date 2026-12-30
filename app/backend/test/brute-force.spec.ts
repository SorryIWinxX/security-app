import { TestApp } from './test-app';

const DANA = 'dana@example.com';

let app: TestApp;

// The counters live in the server, so each test needs a new one.
beforeEach(async () => {
  app = await TestApp.start();
});
afterEach(() => app.stop());

/** Attempts one after another, each saying that it comes from a different address. */
async function attempts(count: number, email: (index: number) => string): Promise<number[]> {
  const statuses: number[] = [];
  for (let index = 0; index < count; index += 1) {
    const { status } = await app
      .logIn(email(index), 'wrong')
      .set('X-Forwarded-For', `203.0.113.${String(index)}`);
    statuses.push(status);
  }
  return statuses;
}

it('blocks an account after 5 wrong passwords, even with the right one', async () => {
  expect(await attempts(6, () => DANA)).toEqual([401, 401, 401, 401, 401, 429]);
  const blocked = await app.logIn(DANA, process.env.DEMO_ADMIN_PASSWORD).expect(429);
  expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(800);
  expect(blocked.body).toMatchObject({ message: 'Demasiados intentos fallidos.' });
  await app.logIn('dental@example.com', process.env.DEMO_COMPANY_PASSWORD).expect(200);
});

it('blocks an unknown account in the same way', async () => {
  expect(await attempts(6, () => 'nobody@example.com')).toEqual([401, 401, 401, 401, 401, 429]);
});

it('blocks an address that tries many accounts, whatever X-Forwarded-For says', async () => {
  const statuses = await attempts(21, (index) => `user${String(index)}@example.com`);
  expect(statuses).toEqual([...Array<number>(20).fill(401), 429]);
});

it('does not let simultaneous attempts pass together', async () => {
  const responses = await Promise.all(Array.from({ length: 12 }, () => app.logIn(DANA, 'wrong')));
  expect(responses.filter(({ status }) => status === 401)).toHaveLength(5);
});
