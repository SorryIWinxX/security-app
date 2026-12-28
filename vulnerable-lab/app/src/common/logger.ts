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
 * personales en TODOS los niveles (log, info, warn, error, debug). El resto del
 * codigo no cambia: la correccion es un unico sanitizador central.
 */

const SENSITIVE_KEYS = new Set([
  'password',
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
  'nationalId',
  'cedula',
  'documento',
]);

function maskValue(key: string, value: unknown): unknown {
  if (value == null) return value;
  const str = String(value);
  const k = key.toLowerCase();
  if (k.includes('email') || k.includes('correo')) {
    // ana.ruiz@example.com -> a***@example.com
    const [user, domain] = str.split('@');
    if (domain) return `${user.slice(0, 1)}***@${domain}`;
    return '***';
  }
  if (k.includes('password') || k.includes('contrasena') || k === 'pass') return '***';
  if (k.includes('token') || k.includes('jwt') || k.includes('authorization')) {
    return str.length > 8 ? `${str.slice(0, 4)}...[redactado]` : '***';
  }
  // cedula / telefono / documento: deja solo los ultimos 2 digitos.
  return str.length <= 2 ? '**' : `${'*'.repeat(str.length - 2)}${str.slice(-2)}`;
}

export function sanitize(value: unknown, keyHint = ''): unknown {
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
  const payload = isFixed() ? sanitize(meta) : meta;
  if (meta === undefined) console[level](message);
  else console[level](message, JSON.stringify(payload));
}
