import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

/** The `database` folder at the root of the repository, from both `src` and `dist`. */
export const DATABASE_FOLDER = join(__dirname, '../../../database');

/**
 * Runs a file of the `database` folder, one statement at a time because the driver rejects
 * several in one query. A statement ends with a semicolon at the end of a line.
 *
 * @param connection Where to run it: a migration's runner or a transaction's manager.
 * @param fileName File inside `database`.
 *
 * @author Daniel Fernando La Rotta Peña
 * @version 2026-12-25
 * @since 1.0.0
 */
export async function runSqlFile(
  connection: { query(sql: string): Promise<unknown> },
  fileName: string,
): Promise<void> {
  const sql = await readFile(join(DATABASE_FOLDER, fileName), 'utf8');
  for (const statement of sql.split(/;\s*$/m)) {
    if (statement.trim() !== '') await connection.query(statement);
  }
}
