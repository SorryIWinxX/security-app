import type { DataSourceOptions } from 'typeorm';
import { Application } from '../applications/application.entity';
import { User } from '../auth/user.entity';
import { Candidate } from '../candidates/candidate.entity';
import { Company } from '../companies/company.entity';
import { Opening } from '../openings/opening.entity';
import { InitialSchema1766620800000 } from './1766620800000-initial-schema';
import { Users1798416000000 } from './1798416000000-users';
import { Portal1798588800000 } from './1798588800000-portal';
import { Companies1798675200000 } from './1798675200000-companies';

/** DATABASE_NAME replaces the database in the URL: hosts often hand out a URL to a system one. */
function databaseUrl(): string {
  // No fallback: a default would be a credential in the source code (CWE-798).
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set. Run `npm run env`.');
  const url = new URL(process.env.DATABASE_URL);
  if (process.env.DATABASE_NAME) url.pathname = `/${process.env.DATABASE_NAME}`;
  return url.href;
}

export function databaseOptions(): DataSourceOptions {
  return {
    type: 'mysql',
    url: databaseUrl(),
    // `ssl` is deprecated in the driver's types, but it is the only name TypeORM passes on.
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    ...(process.env.DATABASE_SSL === 'true' ? { ssl: { rejectUnauthorized: true } } : {}),
    timezone: 'Z',
    entities: [Company, Opening, Candidate, Application, User],
    migrations: [
      InitialSchema1766620800000,
      Users1798416000000,
      Portal1798588800000,
      Companies1798675200000,
    ],
    migrationsRun: true,
  };
}
