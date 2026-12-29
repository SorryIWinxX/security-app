import { jwtOptions } from './jwt-options';

const saved = process.env.JWT_SECRET;
afterEach(() => {
  if (saved === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = saved;
});

it('does not start without a secret', () => {
  delete process.env.JWT_SECRET;
  expect(jwtOptions).toThrow('JWT_SECRET is not set');
  process.env.JWT_SECRET = '';
  expect(jwtOptions).toThrow('JWT_SECRET is not set');
});

it('does not start with a secret shorter than 32 bytes', () => {
  process.env.JWT_SECRET = 'x'.repeat(31);
  expect(jwtOptions).toThrow('at least 32 bytes');
  process.env.JWT_SECRET = 'x'.repeat(32);
  expect(jwtOptions).not.toThrow();
});
