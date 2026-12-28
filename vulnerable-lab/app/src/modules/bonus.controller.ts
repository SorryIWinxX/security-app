import { BadRequestException, Controller, Get, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { isFixed } from '../lab-mode';

/**
 * BONUS - Open redirect (CWE-601). GET /go?url=...
 * "Continuar" tras iniciar sesion.
 * Modo vulnerable: redirige a cualquier URL (phishing).
 * Modo fixed: solo rutas relativas internas.
 */
@Controller('go')
export class BonusController {
  @Get()
  go(@Query('url') url = '', @Res() res: Response) {
    if (!url) throw new BadRequestException('Falta url.');
    if (isFixed()) {
      // Solo rutas internas: debe empezar por "/" y no por "//" ni "/\".
      if (!url.startsWith('/') || url.startsWith('//') || url.startsWith('/\\')) {
        throw new BadRequestException('Redireccion externa no permitida.');
      }
    }
    res.redirect(302, url);
  }
}
