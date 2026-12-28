import { Controller, ForbiddenException, Get, NotFoundException, Param, Req } from '@nestjs/common';
import type { Request } from 'express';
import { isFixed } from '../lab-mode';
import { query } from '../common/db';
import { currentUser } from '../common/auth';

@Controller('applications')
export class ApplicationsController {
  /**
   * V09 - IDOR (CWE-639). GET /applications/:id
   * Cada postulacion pertenece a un recruiter (owner_recruiter_id) y contiene
   * notas privadas.
   * Modo vulnerable: devuelve cualquier id sin comprobar el dueno.
   * Modo fixed: el recruiter solo ve lo suyo (o 'admin' ve todo).
   */
  @Get(':id')
  async get(@Param('id') id: string, @Req() req: Request) {
    const user = currentUser(req); // ambos modos requieren token valido
    const rows = await query<any>(
      'SELECT id, candidate_id, owner_recruiter_id, status, notes FROM applications WHERE id = ?',
      [id],
    );
    const app = rows[0];
    if (!app) throw new NotFoundException('No existe la postulacion.');

    if (isFixed() && user.role !== 'admin' && app.owner_recruiter_id !== user.sub) {
      throw new ForbiddenException('No es su postulacion.');
    }
    return app;
  }
}
