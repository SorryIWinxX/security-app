import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { DataSource } from 'typeorm';
import { DATABASE_FOLDER } from '../database/run-sql-file';
import { hashPassword, verifyPassword } from './password';
import { User } from './user.entity';

type DemoUser = Pick<User, 'email' | 'role'> &
  Partial<Pick<User, 'recruiterId' | 'candidateId'>> & { readonly passwordVariable: string };

/** Accounts for local use, with the name of the variable that holds each password. */
export async function demoUsers(): Promise<readonly DemoUser[]> {
  return JSON.parse(await readFile(join(DATABASE_FOLDER, 'demo-users.json'), 'utf8')) as DemoUser[];
}

/**
 * Creates the demo accounts, or updates the ones whose password or role is not the expected
 * one. An account without a password in the environment is skipped, so a real deployment has none.
 *
 * @param dataSource Database that already has the sample recruiters and candidates.
 *
 * @author Daniel Fernando La Rotta Peña
 * @version 2026-12-28
 * @since 1.0.0
 */
export async function saveDemoUsers(dataSource: DataSource): Promise<void> {
  const users = dataSource.getRepository(User);
  for (const { email, role, recruiterId, candidateId, passwordVariable } of await demoUsers()) {
    const password = process.env[passwordVariable];
    if (!password) continue;
    if (password.length < 12) throw new Error(`${passwordVariable} needs at least 12 characters.`);
    const saved = await users.findOne({
      where: { email },
      select: { id: true, role: true, passwordHash: true },
    });
    if (saved?.role === role && (await verifyPassword(password, saved.passwordHash))) continue;
    const passwordHash = await hashPassword(password);
    if (saved === null) await users.insert({ email, role, recruiterId, candidateId, passwordHash });
    else await users.update(saved.id, { role, passwordHash });
  }
}
