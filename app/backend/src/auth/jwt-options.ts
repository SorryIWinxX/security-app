import type { JwtModuleOptions } from '@nestjs/jwt';

export const TOKEN_SECONDS = 30 * 60;
export const ISSUER = 'candidate-openings';
export const AUDIENCE = 'candidate-openings-api';

/**
 * Settings to sign and verify tokens. The algorithm is fixed on both sides, so a token cannot
 * choose `none` or another one, and `maxAge` also rejects a token without an expiry.
 *
 * @returns Options for Nest's JwtModule.
 * @throws If JWT_SECRET is missing or shorter than 32 bytes, so the server does not start.
 *
 * @author Daniel Fernando La Rotta Peña
 * @version 2026-12-28
 * @since 1.0.0
 */
export function jwtOptions(): JwtModuleOptions {
  const secret = process.env.JWT_SECRET;
  // No fallback: a default would let anyone who reads the code sign tokens (CWE-798).
  if (!secret) throw new Error('JWT_SECRET is not set. Run `npm run env`.');
  if (Buffer.byteLength(secret) < 32) throw new Error('JWT_SECRET needs at least 32 bytes.');
  return {
    secret,
    signOptions: {
      algorithm: 'HS256',
      issuer: ISSUER,
      audience: AUDIENCE,
      expiresIn: TOKEN_SECONDS,
    },
    verifyOptions: {
      algorithms: ['HS256'],
      issuer: ISSUER,
      audience: AUDIENCE,
      maxAge: TOKEN_SECONDS,
    },
  };
}
