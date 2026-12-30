import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseEnv } from 'node:util';

const NAMES = [
  'MYSQL_ROOT_PASSWORD',
  'DATABASE_URL',
  'TEST_DATABASE_URL',
  'JWT_SECRET',
  'DEMO_ADMIN_PASSWORD',
  'DEMO_RECRUITER_PASSWORD',
  'DEMO_CANDIDATE_PASSWORD',
];

let folder: string;
let file: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'ensure-env-'));
  file = join(folder, '.env');
  mkdirSync(join(folder, 'scripts'));
  copyFileSync(join(__dirname, '../../scripts/ensure-env.mjs'), join(folder, 'scripts/ensure-env.mjs'));
});
afterEach(() => {
  rmSync(folder, { recursive: true });
});

function run(): NodeJS.Dict<string> {
  execFileSync(process.execPath, [join(folder, 'scripts/ensure-env.mjs')]);
  return parseEnv(readFileSync(file, 'utf8'));
}

it('creates every variable once and then leaves the file alone', () => {
  const values = run();
  expect(Object.keys(values).sort()).toEqual(NAMES.sort());
  expect(values.JWT_SECRET).toHaveLength(64);
  const text = readFileSync(file, 'utf8');
  run();
  expect(readFileSync(file, 'utf8')).toBe(text);
});

it('adds what an older file lacks and keeps its text', () => {
  // The @ must be escaped inside the URL.
  const password = `${randomBytes(8).toString('hex')}@`;
  const old = `# mine\nMYSQL_ROOT_PASSWORD=${password}\nDATABASE_URL=custom\nJWT_SECRET=`;
  writeFileSync(file, old);
  const values = run();
  expect(readFileSync(file, 'utf8').startsWith(`${old}\n`)).toBe(true);
  expect(values).toMatchObject({ DATABASE_URL: 'custom' });
  expect(values.MYSQL_ROOT_PASSWORD).toBe(password);
  expect(values.TEST_DATABASE_URL).toBe(
    `mysql://root:${encodeURIComponent(password)}@localhost:3307/recruiting_test`,
  );
  expect(values.JWT_SECRET).toHaveLength(64);
});
