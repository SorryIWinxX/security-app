import { hashPassword, verifyPassword } from './password';

it('accepts the right password and rejects another one', async () => {
  const hash = await hashPassword('correct horse');
  expect(hash).toMatch(/^scrypt\$32768\$8\$3\$/);
  expect(hash).not.toContain('correct horse');
  expect(await verifyPassword('correct horse', hash)).toBe(true);
  expect(await verifyPassword('correct horsf', hash)).toBe(false);
});

it('salts: the same password never gives the same hash', async () => {
  expect(await hashPassword('same')).not.toBe(await hashPassword('same'));
});

it('refuses a hash in another format', async () => {
  await expect(verifyPassword('x', 'plain text')).rejects.toThrow('Unknown password hash format.');
});
