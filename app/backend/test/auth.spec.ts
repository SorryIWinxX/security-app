import { createHmac, randomBytes } from 'node:crypto';
import { JwtService, type JwtSignOptions } from '@nestjs/jwt';
import { saveDemoUsers } from '../src/auth/demo-users';
import { AUDIENCE, ISSUER } from '../src/auth/jwt-options';
import { TestApp } from './test-app';

const DANA = 'dana@example.com';
const DENTAL = 'dental@example.com';

let app: TestApp;
let danaId: string;

beforeAll(async () => {
  app = await TestApp.start();
  const me = await app.as('admin').get('/api/auth/me').expect(200);
  danaId = (me.body as { id: string }).id;
});
afterAll(() => app.stop());

const base64url = (value: object): string => Buffer.from(JSON.stringify(value)).toString('base64url');

const seconds = (): number => Math.floor(Date.now() / 1000);

/** A token like the server's, except for what the test changes. */
function forge(options: JwtSignOptions = {}, payload: object = { sub: danaId, ver: 0 }): string {
  return new JwtService().sign({ exp: seconds() + 60, ...payload }, {
    secret: process.env.JWT_SECRET,
    algorithm: 'HS256',
    issuer: ISSUER,
    audience: AUDIENCE,
    ...options,
  });
}

/** The library refuses to sign with an empty key, so this does it by hand. */
function signedWithEmptyKey(): string {
  const content = forge().split('.').slice(0, 2).join('.');
  return `${content}.${createHmac('sha256', '').update(content).digest('base64url')}`;
}

function unsigned(): string {
  const now = seconds();
  const payload = { sub: danaId, ver: 0, iss: ISSUER, aud: AUDIENCE, iat: now, exp: now + 60 };
  return `${base64url({ alg: 'none', typ: 'JWT' })}.${base64url(payload)}.`;
}

describe('login', () => {
  it('gives a token that works, and never the password hash', async () => {
    const login = await app.logIn(DANA, process.env.DEMO_ADMIN_PASSWORD).expect(200);
    expect(login.body).toEqual({ accessToken: expect.any(String) as string, expiresIn: 1800 });
    expect(login.headers['cache-control']).toBe('no-store');

    const me = await app.withToken((login.body as { accessToken: string }).accessToken).get('/api/auth/me');
    expect(me.body).toEqual({
      id: danaId,
      email: DANA,
      role: 'admin',
      company: null,
      candidate: null,
      mustChangePassword: false,
    });
  });

  it('ignores the case of the email', async () => {
    await app.logIn(' Dental@Example.com ', process.env.DEMO_COMPANY_PASSWORD).expect(200);
  });

  it('answers the same to an unknown account and to a wrong password', async () => {
    const wrong = await app.logIn(DANA, 'wrong').expect(401);
    const unknown = await app.logIn('nobody@example.com', 'wrong').expect(401);
    expect(unknown.body).toEqual(wrong.body);
  });

  it('treats an accented email as another account', async () => {
    await app.logIn('dána@example.com', process.env.DEMO_ADMIN_PASSWORD).expect(401);
  });

  it.each([
    ['an unknown property', { email: DANA, password: 'x', role: 'admin' }],
    ['a missing password', { email: DANA }],
    ['an object instead of a password', { email: DANA, password: { $ne: null } }],
    ['a list instead of an email', { email: [DANA], password: 'x' }],
    ['a huge password', { email: DANA, password: 'x'.repeat(129) }],
  ])('rejects %s', async (_name, body) => {
    await app.anonymous.post('/api/auth/login').send(body).expect(400);
  });
});

describe('tokens', () => {
  it('accepts one signed with the key of the server', async () => {
    await app.withToken(forge()).get('/api/auth/me').expect(200);
  });

  it.each<[string, () => string]>([
    ['alg: none', unsigned],
    ['another key', () => forge({ secret: randomBytes(32).toString('hex') })],
    ['an empty key', signedWithEmptyKey],
    ['no signature', () => `${forge().split('.').slice(0, 2).join('.')}.`],
    ['another algorithm', () => forge({ algorithm: 'HS512' })],
    ['an expired token', () => forge({}, { sub: danaId, ver: 0, exp: seconds() - 1 })],
    [
      'a token too old, even if it says that it has not expired',
      () => forge({}, { sub: danaId, ver: 0, iat: seconds() - 3600, exp: seconds() + 3600 }),
    ],
    ['another issuer', () => forge({ issuer: 'other' })],
    ['another audience', () => forge({ audience: 'other' })],
    ['no account', () => forge({}, { ver: 0 })],
    ['no version', () => forge({}, { sub: danaId })],
    ['an old version', () => forge({}, { sub: danaId, ver: -1 })],
    ['an unknown account', () => forge({}, { sub: 'nobody', ver: 0 })],
    ['an account that is not text', () => forge({}, { sub: { id: danaId }, ver: 0 })],
    ['text that is not a token', () => 'nonsense'],
  ])('rejects %s', async (_name, token) => {
    await app.withToken(token()).get('/api/auth/me').expect(401);
  });

  it('rejects a changed payload with the original signature', async () => {
    const [header, , signature] = (app.tokens.c1 ?? '').split('.');
    const payload = base64url({ sub: danaId, ver: 0, iss: ISSUER, aud: AUDIENCE, exp: 9_999_999_999 });
    await app.withToken([header, payload, signature].join('.')).get('/api/auth/me').expect(401);
  });
});

describe('access', () => {
  it('needs a token in every documented route, except the public ones', async () => {
    const docs = await app.anonymous.get('/api/docs-json').expect(200);
    const { paths, components, security } = docs.body as {
      paths: Record<string, Record<string, { security?: object[] }>>;
      components: { securitySchemes: object };
      security: object[];
    };
    expect(components.securitySchemes).toMatchObject({ bearer: { type: 'http', scheme: 'bearer' } });
    expect(security).toEqual([{ bearer: [] }]);

    const open: string[] = [];
    for (const [path, operations] of Object.entries(paths)) {
      for (const [method, operation] of Object.entries(operations)) {
        const agent = app.anonymous;
        const url = path.replace('{id}', 'a1');
        const { status } = await agent[method as 'get' | 'post' | 'patch' | 'put' | 'delete'](url);
        if (status !== 401) open.push(path);
        expect([path, operation.security]).toEqual([path, status === 401 ? undefined : []]);
      }
    }
    expect(open.sort()).toEqual([
      '/api/auth/login',
      '/api/auth/signup',
      '/api/health',
      '/api/jobs',
      '/api/jobs/cities',
      '/api/jobs/{id}',
    ]);
  });

  it('lets only an admin reset the sample data, and logins survive it', async () => {
    await app.anonymous.post('/api/sample-data/reset').expect(401);
    await app.as('c1').post('/api/sample-data/reset').expect(403);
    await app.as('admin').post('/api/sample-data/reset').expect(204);
    await app.as('c1').get('/api/auth/me').expect(200);
    await app.logIn(DENTAL, process.env.DEMO_COMPANY_PASSWORD).expect(200);
  });

  it('applies a role change to tokens already given', async () => {
    const setRole = (role: string, companyId: string | null) =>
      app.dataSource.query('UPDATE users SET role = ?, company_id = ? WHERE id = ?', [role, companyId, danaId]);
    await setRole('company', 'c3');
    await app.as('admin').post('/api/sample-data/reset').expect(403);
    await setRole('admin', null);
    await app.as('admin').post('/api/sample-data/reset').expect(204);
  });
});

it('updates a demo account that changed, and never creates it twice', async () => {
  const password = process.env.DEMO_COMPANY_PASSWORD;
  try {
    process.env.DEMO_COMPANY_PASSWORD = 'another password';
    await app.dataSource.query("UPDATE users SET role = 'admin', company_id = NULL WHERE email = ?", [DENTAL]);
    await saveDemoUsers(app.dataSource);
    await app.logIn(DENTAL, password).expect(401);
    await app.logIn(DENTAL, 'another password').expect(200);
    // The session from before the change is over.
    await app.as('c1').get('/api/auth/me').expect(401);
  } finally {
    process.env.DEMO_COMPANY_PASSWORD = password;
    await saveDemoUsers(app.dataSource);
  }
  expect(await app.dataSource.query('SELECT COUNT(*) AS total FROM users')).toMatchObject([
    { total: '4' },
  ]);
});

it('sends security headers, with inline styles only for Swagger UI', async () => {
  const api = await app.anonymous.get('/api/health').expect(200);
  expect(api.headers['content-security-policy']).toContain("default-src 'self'");
  expect(api.headers['content-security-policy']).not.toContain('unsafe-');
  expect(api.headers['x-content-type-options']).toBe('nosniff');
  expect(api.headers).not.toHaveProperty('x-powered-by');
  const docs = await app.anonymous.get('/api/docs').expect(200);
  expect(docs.headers['content-security-policy']).toContain("style-src 'self' 'unsafe-inline'");
});
