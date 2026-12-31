import * as crypto from 'node:crypto';

/**
 * Hash de contrasenas con scrypt + sal aleatoria. NO es un fallo del laboratorio:
 * el unico defecto intencional de V05 es la asignacion masiva de `access_level`,
 * no como se guardan las credenciales. Por eso el hash es identico en ambos modos.
 *
 * Formato almacenado: `scrypt$<sal-hex>$<derivado-hex>`.
 */
const KEYLEN = 64;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, KEYLEN);
  return `scrypt$${salt.toString('hex')}$${derived.toString('hex')}`;
}

export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  if (!stored) return false;
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const salt = Buffer.from(parts[1], 'hex');
  const expected = Buffer.from(parts[2], 'hex');
  if (expected.length !== KEYLEN) return false;
  const derived = crypto.scryptSync(password, salt, KEYLEN);
  // Comparacion en tiempo constante.
  return expected.length === derived.length && crypto.timingSafeEqual(expected, derived);
}
