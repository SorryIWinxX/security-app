// Creates .env with random secrets, or adds the ones it lacks. Never changes a value it has.
import { randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

const file = fileURLToPath(new URL('../.env', import.meta.url));
const text = existsSync(file) ? readFileSync(file, 'utf8') : '';
const saved = parseEnv(text);
const random = (bytes) => randomBytes(bytes).toString('hex');

const root = saved.MYSQL_ROOT_PASSWORD || random(24);
const local = `mysql://root:${encodeURIComponent(root)}@localhost:3307`;
const wanted = [
  ['MYSQL_ROOT_PASSWORD', root],
  ['DATABASE_URL', `${local}/recruiting`],
  ['TEST_DATABASE_URL', `${local}/recruiting_test`],
  ['JWT_SECRET', random(32)],
  ['DEMO_ADMIN_PASSWORD', random(12)],
  ['DEMO_RECRUITER_PASSWORD', random(12)],
  ['DEMO_CANDIDATE_PASSWORD', random(12)],
];

// An empty value counts as missing: the last line with a name wins.
const missing = wanted.filter(([name]) => !saved[name]);
if (missing.length > 0) {
  const separator = text === '' || text.endsWith('\n') ? '' : '\n';
  const lines = missing.map(([name, value]) => `${name}=${value}\n`);
  appendFileSync(file, separator + lines.join(''), { mode: 0o600 });
  console.log(`Added to .env with random values: ${missing.map(([name]) => name).join(', ')}.`);
}
