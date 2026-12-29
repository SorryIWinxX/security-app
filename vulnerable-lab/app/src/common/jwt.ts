import * as crypto from 'node:crypto';

/**
 * JWT minimo hecho a mano para poder mostrar, sin librerias externas, el fallo
 * V02 (alg:none / clave vacia, CWE-345) y V10 (secreto hardcodeado, CWE-798).
 */
export interface JwtPayload {
  sub: string; // id del recruiter
  role: string;
  [k: string]: unknown;
}

const b64url = (b: Buffer | string): string =>
  Buffer.from(b).toString('base64url');

function hmac(data: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(data).digest('base64url');
}

/** Firma HS256 estandar. */
export function sign(payload: JwtPayload, secret: string): string {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64url(JSON.stringify(payload));
  const sig = hmac(`${header}.${body}`, secret);
  return `${header}.${body}.${sig}`;
}

function decodeParts(token: string): { header: any; payload: JwtPayload; signing: string; sig: string } | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    return { header, payload, signing: `${parts[0]}.${parts[1]}`, sig: parts[2] };
  } catch {
    return null;
  }
}

/**
 * VULNERABLE (V02): confia en el campo `alg` del atacante.
 *  - alg:"none"  -> acepta el token sin verificar firma.
 *  - clave vacia -> igual firma/valida, cualquiera puede forjar tokens.
 */
export function verifyVulnerable(token: string, secret: string): JwtPayload | null {
  const d = decodeParts(token);
  if (!d) return null;
  if (d.header.alg === 'none' || d.header.alg === 'None' || d.header.alg === 'NONE') {
    return d.payload; // firma ignorada
  }
  const expected = hmac(d.signing, secret ?? ''); // secret vacio tambien "valida"
  return expected === d.sig ? d.payload : null;
}

/**
 * FIXED: algoritmo fijado a HS256 en el servidor, clave obligatoria y no vacia,
 * comparacion en tiempo constante. Rechaza alg:none.
 */
export function verifyFixed(token: string, secret: string): JwtPayload | null {
  if (!secret || secret.length < 16) throw new Error('JWT_SECRET ausente o demasiado corto.');
  const d = decodeParts(token);
  if (!d) return null;
  if (d.header.alg !== 'HS256') return null; // el servidor decide el alg, no el token
  const expected = hmac(d.signing, secret);
  const a = Buffer.from(expected);
  const b = Buffer.from(d.sig);
  if (a.length !== b.length) return null;
  return crypto.timingSafeEqual(a, b) ? d.payload : null;
}
