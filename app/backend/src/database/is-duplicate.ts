import { QueryFailedError } from 'typeorm';

/** Whether a unique index refused the write, optionally the one with this name. */
export function isDuplicate(error: unknown, index = ''): boolean {
  return (
    error instanceof QueryFailedError &&
    'code' in error &&
    error.code === 'ER_DUP_ENTRY' &&
    error.message.endsWith(index === '' ? '' : `.${index}'`)
  );
}
