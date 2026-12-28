// Creates .env with a random database password the first time. Never overwrites it.
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL('../.env', import.meta.url));
const password = randomBytes(24).toString('hex');
const local = `mysql://root:${password}@localhost:3307`;
const lines = [
  `MYSQL_ROOT_PASSWORD=${password}`,
  `DATABASE_URL=${local}/recruiting`,
  `TEST_DATABASE_URL=${local}/recruiting_test`,
];

try {
  writeFileSync(file, `${lines.join('\n')}\n`, { flag: 'wx', mode: 0o600 });
  console.log('Created .env with a random database password.');
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
}
