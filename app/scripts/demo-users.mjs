// Prints the demo accounts and their passwords from .env, to log in by hand on this machine.
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const env = new URL('../.env', import.meta.url);
if (!existsSync(env)) throw new Error('There is no .env. Run `npm run env`.');
const values = parseEnv(readFileSync(env, 'utf8'));
const users = JSON.parse(readFileSync(new URL('../database/demo-users.json', import.meta.url), 'utf8'));

for (const { email, role, passwordVariable } of users) {
  const password = values[passwordVariable] || `(no ${passwordVariable}: run npm run env)`;
  console.log(`${role.padEnd(9)}  ${email}  ${password}`);
}
