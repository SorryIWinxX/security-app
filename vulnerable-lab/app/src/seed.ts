/**
 * Crea el esquema y carga datos FICTICIOS. Idempotente: puede correr varias veces.
 * Todos los datos son inventados (dominio reclutamiento).
 */
import { getPool } from './common/db';

async function main(): Promise<void> {
  const pool = getPool();

  await pool.query(`DROP TABLE IF EXISTS applications`);
  await pool.query(`DROP TABLE IF EXISTS candidates`);
  await pool.query(`DROP TABLE IF EXISTS recruiters`);

  await pool.query(`
    CREATE TABLE recruiters (
      id VARCHAR(36) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL UNIQUE,
      password VARCHAR(255) NOT NULL,
      role VARCHAR(32) NOT NULL DEFAULT 'recruiter'
    )`);

  await pool.query(`
    CREATE TABLE candidates (
      id VARCHAR(36) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NULL,
      phone VARCHAR(64) NULL,
      national_id VARCHAR(64) NULL,
      role VARCHAR(255) NULL,
      summary TEXT NULL,
      access_level VARCHAR(32) NOT NULL DEFAULT 'candidate',
      owner_recruiter_id VARCHAR(36) NULL,
      -- Cuenta opcional del candidato (solo cuando se registra con contrasena).
      -- login_email es UNIQUE pero NULLable: MySQL permite varios NULL, asi que
      -- los candidatos sin cuenta no chocan entre si.
      login_email VARCHAR(255) NULL UNIQUE,
      password_hash VARCHAR(255) NULL
    )`);

  await pool.query(`
    CREATE TABLE applications (
      id VARCHAR(36) PRIMARY KEY,
      candidate_id VARCHAR(36) NOT NULL,
      owner_recruiter_id VARCHAR(36) NOT NULL,
      status VARCHAR(32) NOT NULL,
      notes TEXT NULL
    )`);

  // Recruiters (contrasenas ficticias en claro: es parte del laboratorio).
  await pool.query(
    `INSERT INTO recruiters (id, name, email, password, role) VALUES
      ('r1','Dana Reyes','dana@lab.local','dana-password-123','recruiter'),
      ('r2','Omar Pineda','omar@lab.local','omar-password-456','recruiter'),
      ('r3','Admin Lab','admin@lab.local','admin-root-789','admin')`,
  );

  await pool.query(
    `INSERT INTO candidates (id, name, email, phone, national_id, role, summary, access_level, owner_recruiter_id) VALUES
      ('k1','Lucia Ferro','lucia.ferro@example.com','+57 300 111 2233','1032456789','Customer support','Seis anos en soporte telefonico.','candidate','r1'),
      ('k2','Tomas Quill','tomas.quill@example.com','+57 301 222 3344','79123456','Customer support','Lidero un equipo de soporte de ocho personas.','candidate','r1'),
      ('k3','Naledi Stone','naledi.stone@example.com','+57 310 333 4455','52987654','Support engineer','Soporte de aplicaciones web.','candidate','r2')`,
  );

  await pool.query(
    `INSERT INTO applications (id, candidate_id, owner_recruiter_id, status, notes) VALUES
      ('a1','k1','r1','presented','Candidata fuerte. Pretension salarial COP 4.5M.'),
      ('a2','k2','r1','draft','Pendiente validar referencias.'),
      ('a3','k3','r2','presented','NOTA PRIVADA de Omar: no compartir con el cliente aun.')`,
  );

  console.log('seed OK: 3 recruiters, 3 candidatos, 3 postulaciones.');
  await pool.end();
}

void main().catch((e) => {
  console.error('seed fallo:', e);
  process.exit(1);
});
