import {
  Body,
  Controller,
  Get,
  HttpException,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { isFixed } from '../lab-mode';
import { query } from '../common/db';
import { sign } from '../common/jwt';
import { currentUser } from '../common/auth';
import { jwtSecret, HARDCODED_ADMIN_PASSWORD } from '../common/secrets';
import { labLog } from '../common/logger';
import { verifyPassword } from '../common/password';

interface LoginBody {
  email?: string;
  password?: string;
}

// V07 - control de intentos (solo en modo fixed). Ventana simple en memoria.
const attempts = new Map<string, { count: number; first: number }>();
const WINDOW_MS = 60_000;
const MAX_ATTEMPTS = 5;

function rateLimited(key: string): boolean {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || now - entry.first > WINDOW_MS) {
    attempts.set(key, { count: 1, first: now });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_ATTEMPTS;
}

@Controller()
export class AuthController {
  /**
   * POST /auth/login
   * V07 (CWE-307): modo vulnerable NO limita intentos -> fuerza bruta.
   * V08 (CWE-359): modo vulnerable registra el cuerpo con la contrasena en claro.
   * V10 (CWE-798): la contrasena del admin esta hardcodeada en el fuente.
   */
  @Post('auth/login')
  async login(@Body() body: LoginBody, @Req() req: Request) {
    const email = body.email ?? '';
    const password = body.password ?? '';

    // V08: en modo vulnerable esto imprime email + contrasena en claro.
    labLog('info', 'intento de login', { email, password, ip: req.ip });

    if (isFixed()) {
      const key = `${req.ip}:${email}`;
      if (rateLimited(key)) {
        throw new HttpException(
          'Demasiados intentos. Espere un minuto.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    const user = await this.authenticate(email, password);
    if (!user) throw new HttpException('Credenciales invalidas.', HttpStatus.UNAUTHORIZED);

    // Un login exitoso limpia el contador: solo cuentan los intentos fallidos.
    if (isFixed()) attempts.delete(`${req.ip}:${email}`);

    const token = sign({ sub: user.id, role: user.role, email: user.email }, jwtSecret());
    return { token, user: { id: user.id, email: user.email, role: user.role } };
  }

  private async authenticate(email: string, password: string) {
    const rows = await query<any>('SELECT id, email, role, password FROM recruiters WHERE email = :email', {
      email,
    });
    const user = rows[0];
    // V10: puerta trasera con credencial hardcodeada. En modo fixed se ignora.
    if (!isFixed() && password === HARDCODED_ADMIN_PASSWORD) {
      return user ?? { id: 'r-admin', email, role: 'admin' };
    }
    if (!user) return null;
    return user.password === password ? user : null;
  }

  /**
   * POST /auth/candidate-login -> token para un candidato con cuenta.
   * El JWT lleva `role:'candidate'` SIEMPRE; `access_level` nunca viaja en el
   * token, se consulta en la BD al autorizar (ver AdminController). Asi la unica
   * via de escalada es el mass assignment de V05, no el contenido del token.
   * En modo fixed aplica el mismo control de intentos que /auth/login.
   */
  @Post('auth/candidate-login')
  async candidateLogin(@Body() body: LoginBody, @Req() req: Request) {
    const email = body.email;
    const password = body.password;
    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
      throw new HttpException('email y password son obligatorios.', HttpStatus.BAD_REQUEST);
    }

    labLog('info', 'intento de login candidato', { email, password, ip: req.ip });

    if (isFixed()) {
      const key = `cand:${req.ip}:${email}`;
      if (rateLimited(key)) {
        throw new HttpException(
          'Demasiados intentos. Espere un minuto.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    const rows = await query<any>(
      'SELECT id, login_email, password_hash FROM candidates WHERE login_email = :email',
      { email },
    );
    const cand = rows[0];
    if (!cand || !verifyPassword(password, cand.password_hash)) {
      throw new HttpException('Credenciales invalidas.', HttpStatus.UNAUTHORIZED);
    }
    if (isFixed()) attempts.delete(`cand:${req.ip}:${email}`);

    const token = sign({ sub: cand.id, role: 'candidate', email: cand.login_email }, jwtSecret());
    return { token, user: { id: cand.id, email: cand.login_email, access_level: 'candidate' } };
  }

  /** GET /me -> identidad derivada del JWT. Sirve para probar V02. */
  @Get('me')
  me(@Req() req: Request) {
    const u = currentUser(req);
    return { sub: u.sub, role: u.role, email: u.email };
  }
}
