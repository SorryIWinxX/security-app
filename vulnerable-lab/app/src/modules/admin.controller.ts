import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Patch,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { query } from '../common/db';
import { currentUser } from '../common/auth';

/**
 * Zona de administracion. Es el "consumidor" de `access_level`: aqui es donde la
 * asignacion masiva de V05 se vuelve una escalada real. La autorizacion es
 * IDENTICA en ambos modos del laboratorio y es correcta: nunca confia en el rol
 * del token, sino que lee el rol vigente en la BD a partir de `sub`.
 *   - un recruiter con `role='admin'`  -> admin legitimo.
 *   - un candidato con `access_level='admin'` -> admin (en modo vulnerable esto
 *     lo consigue cualquiera via mass assignment; en fixed es imposible).
 * El fallo no esta en esta puerta, sino en que el registro deja escribir el campo.
 */
@Controller('admin')
export class AdminController {
  @Get('candidates')
  async list(@Req() req: Request) {
    await this.requireAdmin(req);
    return query(
      'SELECT id, name, email, phone, national_id, access_level FROM candidates ORDER BY name',
    );
  }

  @Patch('candidates/:id')
  async patch(
    @Param('id') id: string,
    @Body() body: Record<string, any>,
    @Req() req: Request,
  ) {
    await this.requireAdmin(req);

    // Lista blanca de campos editables (igual en ambos modos).
    const updates: Record<string, string> = {};
    if (typeof body.summary === 'string') updates.summary = body.summary;
    if (typeof body.phone === 'string') updates.phone = body.phone;
    const fields = Object.keys(updates);
    if (fields.length === 0) {
      throw new BadRequestException('Nada que actualizar (summary o phone).');
    }

    const exists = await query<any>('SELECT id FROM candidates WHERE id = ?', [id]);
    if (!exists[0]) throw new NotFoundException('No existe el candidato.');

    const setClause = fields.map((f) => `${f} = :${f}`).join(', ');
    await query(`UPDATE candidates SET ${setClause} WHERE id = :id`, { ...updates, id });
    return { id, ...updates };
  }

  /**
   * 401 sin token valido; 403 si el `sub` del token no corresponde a un admin
   * vigente en la BD (ni recruiter admin ni candidato con access_level='admin').
   */
  private async requireAdmin(req: Request): Promise<void> {
    const user = currentUser(req); // lanza 401 si falta o es invalido el token
    const recruiter = await query<any>(
      "SELECT 1 FROM recruiters WHERE id = :sub AND role = 'admin'",
      { sub: user.sub },
    );
    if (recruiter[0]) return;
    const candidate = await query<any>(
      "SELECT 1 FROM candidates WHERE id = :sub AND access_level = 'admin'",
      { sub: user.sub },
    );
    if (candidate[0]) return;
    throw new ForbiddenException('Se requiere rol de administrador.');
  }
}
