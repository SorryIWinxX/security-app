import { isFixed } from '../lab-mode';

/**
 * V08 - Datos personales en logs (CWE-359 / Ley 1581 de 2012, Colombia).
 *
 * Modo vulnerable: `labLog` imprime el objeto tal cual, con cedula, correo,
 * telefono, contrasena y tokens en texto claro. Esos registros quedan en la
 * salida de Docker, en archivos y en cualquier agregador de logs, sin base
 * legal para su tratamiento (principio de finalidad y seguridad, Ley 1581).
 *
 * Modo fixed: el MISMO `labLog` pasa por `sanitize`, que enmascara los datos
 * personales en TODOS los niveles (log, info, warn, error, debug). Enmascara de
 * dos formas complementarias:
 *   1) por NOMBRE de clave (password, email, national_id, ...), y
 *   2) por PATRON dentro de cualquier texto libre (correo, telefono, cedula y
 *      JWT incrustados en un mensaje), que es el caso que se escapaba antes.
 * El resto del codigo no cambia: la correccion es un unico sanitizador central.
 */

// Claves sensibles, SIEMPRE en minuscula: la busqueda es `has(key.toLowerCase())`.
const SENSITIVE_KEYS = new Set([
  'password',
  'password_hash',
  'login_email',
  'contrasena',
  'pass',
  'token',
  'authorization',
  'jwt',
  'email',
  'correo',
  'phone',
  'telefono',
  'national_id',
  'nationalid', // cubre `nationalId` en camelCase
  'cedula',
  'documento',
]);

// Patrones de PII para texto libre. El orden importa: JWT y correo antes que
// las secuencias de digitos, para no trocear un correo o un token.
const JWT_RE = /eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]*)?/g;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// 7 a 13 digitos, admitiendo separadores . - y espacio (telefono / cedula / NIT).
const DIGITS_RE = /\b\d[\d .-]{5,12}\d\b/g;

function maskEmail(str: string): string {
  const [user, domain] = str.split('@');
  if (domain) return `${user.slice(0, 1)}***@${domain}`;
  return '***';
}

function maskDigits(str: string): string {
  const digits = str.replace(/\D/g, '');
  return digits.length <= 2 ? '**' : `${'*'.repeat(digits.length - 2)}${digits.slice(-2)}`;
}

function maskToken(str: string): string {
  return str.length > 8 ? `${str.slice(0, 4)}...[redactado]` : '***';
}

/** Enmascara PII incrustada en una cadena de texto libre. */
function maskFreeText(str: string): string {
  return str
    .replace(JWT_RE, '[jwt-redactado]')
    .replace(EMAIL_RE, (m) => maskEmail(m))
    .replace(DIGITS_RE, (m) => maskDigits(m));
}

function maskValue(key: string, value: unknown): unknown {
  if (value == null) return value;
  const str = String(value);
  const k = key.toLowerCase();
  if (k.includes('email') || k.includes('correo')) return maskEmail(str);
  if (k.includes('password') || k.includes('contrasena') || k === 'pass') return '***';
  if (k.includes('token') || k.includes('jwt') || k.includes('authorization')) return maskToken(str);
  // cedula / telefono / documento / national_id: deja solo los ultimos 2 digitos.
  return maskDigits(str);
}

export function sanitize(value: unknown, keyHint = ''): unknown {
  if (typeof value === 'string') {
    if (keyHint && SENSITIVE_KEYS.has(keyHint.toLowerCase())) return maskValue(keyHint, value);
    return maskFreeText(value); // texto libre: enmascara PII por patron
  }
  if (Array.isArray(value)) return value.map((v) => sanitize(v, keyHint));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE_KEYS.has(k.toLowerCase()) ? maskValue(k, v) : sanitize(v, k);
    }
    return out;
  }
  if (keyHint && SENSITIVE_KEYS.has(keyHint.toLowerCase())) return maskValue(keyHint, value);
  return value;
}

type Level = 'log' | 'info' | 'warn' | 'error' | 'debug';

export function labLog(level: Level, message: string, meta?: unknown): void {
  // Se sanean los datos Y el texto del mensaje: ambos pueden llevar PII.
  const text = isFixed() ? sanitize(message) : message;
  const payload = isFixed() ? sanitize(meta) : meta;
  if (meta === undefined) console[level](text);
  else console[level](text, JSON.stringify(payload));
}
