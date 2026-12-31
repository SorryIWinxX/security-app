import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { DataSource } from 'typeorm';
import { Candidate } from '../candidates/candidate.entity';
import { DATABASE_FOLDER } from '../database/run-sql-file';
import { hashPassword, verifyPassword } from './password';
import { User } from './user.entity';

type DemoUser = Pick<User, 'email' | 'role'> &
  Partial<Pick<User, 'companyId' | 'candidateId'>> & { readonly passwordVariable: string };

/** Accounts for local use, with the name of the variable that holds each password. */
export async function demoUsers(): Promise<readonly DemoUser[]> {
  return JSON.parse(await readFile(join(DATABASE_FOLDER, 'demo-users.json'), 'utf8')) as DemoUser[];
}

/**
 * Creates the demo accounts, or updates the ones whose password or role is not the expected
 * one. An account without a password in the environment is skipped, so a real deployment has none.
 *
 * @param dataSource Database that already has the sample companies and candidates.
 *
 * @author Daniel Fernando La Rotta Peña
 * @version 2026-12-28
 * @since 1.0.0
 */
export async function saveDemoUsers(dataSource: DataSource): Promise<void> {
  const users = dataSource.getRepository(User);
  const { manager } = dataSource;
  for (const { email, role, companyId = null, candidateId = null, passwordVariable } of await demoUsers()) {
    const password = process.env[passwordVariable];
    if (!password) continue;
    if (password.length < 12) throw new Error(`${passwordVariable} needs at least 12 characters.`);
    const saved = await users.findOne({
      where: { email },
      select: { id: true, role: true, passwordHash: true },
    });
    if (saved?.role === role && (await verifyPassword(password, saved.passwordHash))) continue;
    // Lucia can delete her profile, and an admin can give a company's account another email.
    if (saved === null) {
      if (candidateId !== null && !(await manager.existsBy(Candidate, { id: candidateId }))) continue;
      if (companyId !== null && (await users.existsBy({ companyId }))) continue;
    }
    const passwordHash = await hashPassword(password);
    const account = { email, role, companyId, candidateId, passwordHash, mustChangePassword: false };
    if (saved === null) await users.insert(account);
    else await users.update(saved.id, { ...account, tokenVersion: () => 'token_version + 1' });
  }
}
