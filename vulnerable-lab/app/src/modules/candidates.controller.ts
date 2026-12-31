import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Post,
  Query,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import * as crypto from 'node:crypto';
import { isFixed } from '../lab-mode';
import { getPool, query } from '../common/db';
import { labLog } from '../common/logger';
import { hashPassword } from '../common/password';

/** Traduce la colision de `login_email` (UNIQUE) a un 409 limpio. */
function isDuplicateEmail(e: unknown): boolean {
  return !!e && typeof e === 'object' && (e as { code?: string }).code === 'ER_DUP_ENTRY';
}

@Controller('candidates')
export class CandidatesController {
  /**
   * V01 - Inyeccion SQL (CWE-89).
   * GET /candidates/search?role=...
   * Modo vulnerable: concatena `role` en el SQL -> UNION hacia la tabla
   * `recruiters` para extraer correos y contrasenas.
   * Modo fixed: consulta parametrizada.
   */
  @Get('search')
  async search(@Query('role') role = '') {
    if (isFixed()) {
      return query('SELECT id, name, role FROM candidates WHERE role = ?', [role]);
    }
    const sql = `SELECT id, name, role FROM candidates WHERE role = '${role}'`;
    labLog('debug', 'SQL busqueda', { sql });
    return query(sql);
  }

  /**
   * V05 - Mass assignment (CWE-915).
   * POST /candidates (registro de candidato, publico, sin token)
   * El registro acepta un `password` OPCIONAL para crear cuenta de candidato:
   * sin password todo sigue como antes; con password hace falta `email`.
   * Modo vulnerable: inserta todas las claves del cuerpo, incluido `access_level`
   * -> el candidato se auto-asigna rol 'admin', y como `/admin/*` consulta ese
   *    campo en la BD, la escalada es efectiva (ver poc/v05-mass-assignment.sh).
   * Modo fixed: lista blanca de campos; `access_level` siempre 'candidate'.
   * En AMBOS modos la cuenta (login_email, password_hash) se deriva solo de
   * `password`, nunca se toma de claves crudas del cuerpo.
   */
  @Post()
  async create(@Body() body: Record<string, any>) {
    const id = crypto.randomUUID();
    const account = this.buildAccount(body);

    if (isFixed()) {
      const allowed = {
        id,
        name: String(body.name ?? ''),
        email: String(body.email ?? ''),
        phone: String(body.phone ?? ''),
        national_id: String(body.national_id ?? ''),
        summary: String(body.summary ?? ''),
        access_level: 'candidate', // nunca desde el cuerpo
        owner_recruiter_id: null,
        login_email: account.login_email,
        password_hash: account.password_hash,
      };
      if (!allowed.name) throw new BadRequestException('name es obligatorio.');
      try {
        await query(
          `INSERT INTO candidates (id, name, email, phone, national_id, summary, access_level, owner_recruiter_id, login_email, password_hash)
           VALUES (:id, :name, :email, :phone, :national_id, :summary, :access_level, :owner_recruiter_id, :login_email, :password_hash)`,
          allowed,
        );
      } catch (e) {
        if (isDuplicateEmail(e)) throw new ConflictException('Ese correo ya tiene cuenta.');
        throw e;
      }
      return { id, access_level: allowed.access_level };
    }

    // Vulnerable: confia en las claves que mande el cliente para TODO, salvo las
    // de la cuenta (login_email, password_hash), que solo se derivan de `password`.
    const { password: _pw, password_hash: _ph, login_email: _le, ...clientKeys } = body;
    const record = {
      id,
      access_level: 'candidate',
      owner_recruiter_id: null,
      ...clientKeys,
      login_email: account.login_email,
      password_hash: account.password_hash,
    };
    const keys = Object.keys(record);
    const cols = keys.join(', ');
    const placeholders = keys.map((k) => `:${k}`).join(', ');
    labLog('info', 'nuevo candidato', record); // V08 tambien aqui
    try {
      await getPool().query(
        `INSERT INTO candidates (${cols}) VALUES (${placeholders})`,
        record,
      );
    } catch (e) {
      if (isDuplicateEmail(e)) throw new ConflictException('Ese correo ya tiene cuenta.');
      throw e;
    }
    return { id, access_level: record.access_level };
  }

  /** Deriva la cuenta a partir de `password`. Igual en ambos modos. */
  private buildAccount(body: Record<string, any>): {
    login_email: string | null;
    password_hash: string | null;
  } {
    if (body.password === undefined || body.password === null) {
      return { login_email: null, password_hash: null };
    }
    if (typeof body.password !== 'string' || !body.password) {
      throw new BadRequestException('password debe ser una cadena no vacia.');
    }
    if (typeof body.email !== 'string' || !body.email) {
      throw new BadRequestException('email es obligatorio cuando se define password.');
    }
    return { login_email: body.email, password_hash: hashPassword(body.password) };
  }

  /**
   * BONUS - Stored XSS. GET /candidates/:id/card devuelve HTML.
   * Modo vulnerable: incrusta `summary` sin escapar.
   * Modo fixed: escapa el HTML.
   */
  @Get(':id/card')
  @Header('Content-Type', 'text/html; charset=utf-8')
  async card(@Param('id') id: string): Promise<string> {
    const rows = await query<any>('SELECT name, summary FROM candidates WHERE id = ?', [id]);
    const c = rows[0];
    if (!c) return '<p>no existe</p>';
    const summary = isFixed() ? escapeHtml(c.summary) : c.summary;
    const name = isFixed() ? escapeHtml(c.name) : c.name;
    return `<!doctype html><html><body><h1>${name}</h1><div class="summary">${summary}</div></body></html>`;
  }
}

function escapeHtml(s: string): string {
  return String(s).replace(/[&<>"']/g, (ch) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] as string),
  );
}
