import { SafeLogger } from './safe-logger';

let output = '';

beforeEach(() => {
  output = '';
  const write = (chunk: string | Uint8Array): boolean => {
    output += String(chunk);
    return true;
  };
  jest.spyOn(process.stdout, 'write').mockImplementation(write);
  jest.spyOn(process.stderr, 'write').mockImplementation(write);
});
afterEach(() => {
  jest.restoreAllMocks();
});

describe.each([false, true])('with json: %s', (json) => {
  it.each(['log', 'error', 'warn', 'debug', 'verbose', 'fatal'] as const)('redacts at level %s', (level) => {
    const logger = new SafeLogger({ json, logLevels: ['verbose'] });
    logger[level]('Mail to ana@example.com', { password: 'hunter2' }, 'Context 3001234567');
    expect(output).toContain('Mail to [REDACTED]');
    expect(output).not.toMatch(/ana@|hunter2|3001234567/);
  });

  it('redacts errors and stacks', () => {
    const logger = new SafeLogger({ json });
    logger.error(new Error('No ana@example.com'));
    logger.error('Failed', 'Error: ana@example.com\n    at file.js:1:1', 'Context');
    expect(output).toContain('Failed');
    expect(output).not.toContain('ana@');
  });
});
