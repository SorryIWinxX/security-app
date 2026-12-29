import { ATTEMPTS_PER_ACCOUNT, ATTEMPTS_PER_IP, LoginThrottle } from './login-throttle';

const MINUTE = 60_000;
let throttle: LoginThrottle;

beforeEach(() => {
  jest.useFakeTimers({ now: 0 });
  throttle = new LoginThrottle();
});
afterEach(() => jest.useRealTimers());

const take = (times: number, ip: (index: number) => string, email: (index: number) => string) =>
  Array.from({ length: times }, (_, index) => throttle.take(ip(index), email(index)));

it('blocks an account after 5 failures, from any address, until 15 minutes pass', () => {
  const allowed = take(ATTEMPTS_PER_ACCOUNT, (index) => `10.0.0.${String(index)}`, () => 'a');
  expect(allowed).toEqual([0, 0, 0, 0, 0]);
  jest.advanceTimersByTime(5 * MINUTE);
  expect(throttle.take('10.0.0.99', 'a')).toBe(600);
  expect(throttle.take('10.0.0.99', 'b')).toBe(0);
  jest.advanceTimersByTime(10 * MINUTE);
  expect(throttle.take('10.0.0.99', 'a')).toBe(0);
});

it('blocks an address after 20 failures on different accounts', () => {
  take(ATTEMPTS_PER_IP, () => 'ip', String);
  expect(throttle.take('ip', 'new')).toBe(900);
  expect(throttle.take('other', 'new')).toBe(0);
});

it('forgets the failures of an account that logs in, but not those of the address', () => {
  take(4, () => 'ip', () => 'a');
  throttle.take('ip', 'a');
  throttle.succeed('ip', 'a');
  expect(take(ATTEMPTS_PER_ACCOUNT, () => 'other', () => 'a')).toEqual([0, 0, 0, 0, 0]);
  take(ATTEMPTS_PER_IP - 4, () => 'ip', String);
  expect(throttle.take('ip', 'new')).toBeGreaterThan(0);
});

it('keeps a limited number of counters', () => {
  take(12_000, String, String);
  expect((throttle as unknown as { counters: Map<string, unknown> }).counters.size).toBe(10_000);
});
