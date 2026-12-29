import { randomBytes } from 'node:crypto';
import { redact } from './redact';

const base64url = (value: object): string => Buffer.from(JSON.stringify(value)).toString('base64url');
const PASSWORD = randomBytes(8).toString('hex');
const JWT = `${base64url({ alg: 'HS256' })}.${base64url({ sub: 'someone' })}.c2lnbmF0dXJl`;

it.each([
  ['email', 'Hello ana.perez+x@correo.com.co!', 'ana.perez'],
  ['mobile', 'call 3001234567 now', '3001234567'],
  ['mobile with spaces', 'call 300 123 4567 now', '123 4567'],
  ['mobile with country', 'call +57 300-123-4567 now', '4567'],
  ['landline', 'call (601) 234 5678 now', '5678'],
  ['ID', 'user 1023456789 failed', '1023456789'],
  ['old ID', 'user 52123456 failed', '52123456'],
  ['ID with dots', 'user 1.023.456.789 failed', '456'],
  ['labelled ID', 'CC-1023456789', '1023456789'],
  ['NIT', 'NIT 900.123.456-7', '456-7'],
  ['JWT', `token was ${JWT}`, 'eyJ'],
  ['unsigned JWT', JWT.replace(/[^.]*$/, ''), 'eyJ'],
  ['bearer header', 'Authorization: Bearer abc.def-123', 'abc'],
  ['basic header', 'Authorization: Basic dXNlcjpwYXNz', 'dXNl'],
  ['password', 'password=hunter2', 'hunter2'],
  ['password with spaces in JSON', '{"password":"my long secret"}', 'long'],
  ['environment variable', 'DEMO_ADMIN_PASSWORD=abc123', 'abc123'],
  ['access token', '{"accessToken": "opaque-value"}', 'opaque'],
  ['database URL', `mysql://root:${PASSWORD}@localhost:3307/db`, PASSWORD],
])('removes: %s', (_name, text, secret) => {
  const safe = redact(text);
  expect(safe).toContain('[REDACTED]');
  expect(safe).not.toContain(secret);
});

it.each([
  'Mapped {/api/candidates/:id/summary, PATCH} route',
  'Login: user 12345678-1234-4123-8123-123456789012.',
  'Nest application successfully started +25ms',
  '2026-12-28 listening on port 3000',
])('keeps: %s', (text) => {
  expect(redact(text)).toBe(text);
});

it('cleans objects by property name and by value, at any depth', () => {
  const input = { user: { password: 'x y', phone: 1, notes: ['ana@example.com'] }, id: 1023456789n, ok: 7 };
  expect(redact(input)).toEqual({
    user: { password: '[REDACTED]', phone: '[REDACTED]', notes: ['[REDACTED]'] },
    id: '[REDACTED]',
    ok: 7,
  });
  expect(input.user.password).toBe('x y');
});

it('cleans errors and drops the SQL parameters attached to them', () => {
  const error = Object.assign(new Error("Duplicate entry 'ana@example.com'"), { parameters: ['raw'] });
  const safe = String(redact(new Error('Failed', { cause: error })));
  expect(safe).toContain('Cause: Error: Duplicate entry');
  expect(safe).toContain('redact.spec');
  expect(safe).not.toMatch(/ana@|raw/);
});

it('survives circular references, functions and binary data', () => {
  const loop: Record<string, unknown> = { bytes: Buffer.from('secret'), lazy: () => 'ana@example.com' };
  loop.self = loop;
  expect(redact(loop)).toEqual({ bytes: '[Binary]', lazy: '[Function lazy]', self: '[Circular]' });
});

it('stays fast on a long hostile line', () => {
  const start = performance.now();
  for (const piece of ['a', '1', 'a.', '3 ', '+1', 'a@', 'token', '://']) redact(piece.repeat(20_000));
  expect(performance.now() - start).toBeLessThan(2000);
});
