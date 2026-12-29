import type { Request } from 'express';
import { UnauthorizedException } from '@nestjs/common';
import { isFixed } from '../lab-mode';
import { jwtSecret } from './secrets';
import { JwtPayload, verifyFixed, verifyVulnerable } from './jwt';

/** Lee y valida el Bearer token segun el modo del laboratorio. */
export function currentUser(req: Request): JwtPayload {
  const header = req.header('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : header;
  if (!token) throw new UnauthorizedException('Falta el token Bearer.');
  const payload = isFixed()
    ? verifyFixed(token, jwtSecret())
    : verifyVulnerable(token, jwtSecret());
  if (!payload) throw new UnauthorizedException('Token invalido.');
  return payload;
}
