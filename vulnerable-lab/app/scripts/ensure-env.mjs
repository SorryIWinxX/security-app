// Genera vulnerable-lab/.env con contrasenas aleatorias la primera vez.
// Nunca sobrescribe un .env existente. git lo ignora.
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL('../../.env', import.meta.url));
const randomDbPass = randomBytes(24).toString('hex');
const jwtSecret = randomBytes(32).toString('hex');

const lines = [
  `MYSQL_ROOT_PASSWORD=${randomDbPass}`,
  `DATABASE_URL=mysql://root:${randomDbPass}@db:3306/lab`,
  // Secreto JWT solo para el modo fixed (el modo vulnerable usa el hardcodeado).
  `JWT_SECRET=${jwtSecret}`,
];

try {
  writeFileSync(file, `${lines.join('\n')}\n`, { flag: 'wx', mode: 0o600 });
  console.log('Creado vulnerable-lab/.env con contrasenas aleatorias.');
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.log('vulnerable-lab/.env ya existe; no se toca.');
}
