import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Post,
  Query,
  BadRequestException,
} from '@nestjs/common';
import * as crypto from 'node:crypto';
import { isFixed } from '../lab-mode';
import { getPool, query } from '../common/db';
import { labLog } from '../common/logger';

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
   * POST /candidates (registro de candidato)
   * Modo vulnerable: inserta todas las claves del cuerpo, incluido `access_level`
   * -> el candidato se auto-asigna rol 'admin'.
   * Modo fixed: lista blanca de campos; `access_level` siempre 'candidate'.
   */
  @Post()
  async create(@Body() body: Record<string, any>) {
    const id = crypto.randomUUID();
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
      };
      if (!allowed.name) throw new BadRequestException('name es obligatorio.');
      await query(
        `INSERT INTO candidates (id, name, email, phone, national_id, summary, access_level, owner_recruiter_id)
         VALUES (:id, :name, :email, :phone, :national_id, :summary, :access_level, :owner_recruiter_id)`,
        allowed,
      );
      return { id, access_level: allowed.access_level };
    }

    // Vulnerable: confia en las claves que mande el cliente.
    const record = { id, access_level: 'candidate', owner_recruiter_id: null, ...body };
    const keys = Object.keys(record);
    const cols = keys.join(', ');
    const placeholders = keys.map((k) => `:${k}`).join(', ');
    labLog('info', 'nuevo candidato', record); // V08 tambien aqui
    await getPool().query(
      `INSERT INTO candidates (${cols}) VALUES (${placeholders})`,
      record,
    );
    return { id, access_level: record.access_level };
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
