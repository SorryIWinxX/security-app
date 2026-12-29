import { isFixed } from '../lab-mode';

/**
 * V10 - Credencial hardcodeada (CWE-798).
 *
 * Modo vulnerable: el secreto de firma de JWT y la contrasena del admin estan
 * escritos en el codigo fuente. Cualquiera con acceso al repo (o a la imagen)
 * puede forjar un token de admin valido -> ver poc/v10-hardcoded-credential.sh.
 *
 * Modo fixed: ambos se leen del entorno (.env generado al azar, git-ignored).
 */

// gitleaks:allow  Credencial FALSA intencional del laboratorio (V10, CWE-798).
// Reason: secreto de ejemplo para demostrar credenciales hardcodeadas.
// Date: 2026-12-28 · Owner: SorryIWinxX
const HARDCODED_JWT_SECRET = 'lab-admin-signing-key-NO-USAR-EN-PROD-2026';

// gitleaks:allow  Credencial FALSA intencional del laboratorio (V10, CWE-798).
// Reason: contrasena de ejemplo para demostrar credenciales hardcodeadas.
// Date: 2026-12-28 · Owner: SorryIWinxX
export const HARDCODED_ADMIN_PASSWORD = 'Adm1n-Lab-2026!';

export function jwtSecret(): string {
  if (isFixed()) {
    const s = process.env.JWT_SECRET;
    if (!s) throw new Error('JWT_SECRET no esta definida (modo fixed).');
    return s;
  }
  return HARDCODED_JWT_SECRET;
}
