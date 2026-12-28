import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { isFixed } from '../lab-mode';
import { safeFetch } from '../common/ssrf-guard';

/**
 * V03 - SSRF (CWE-918). GET /fetch?url=...
 * "Vista previa" de una URL (por ejemplo el portafolio de un candidato).
 *
 * Modo vulnerable: hace la peticion a cualquier URL -> alcanza el servicio de
 * metadatos FALSO en 169.254.169.254 y roba credenciales (falsas).
 * Modo fixed: safeFetch valida destino, bloquea rangos internos, fija la IP
 * (anti rebinding), controla redirecciones, IPv6 y notaciones alternativas.
 */
@Controller('fetch')
export class FetchController {
  @Get()
  async fetchUrl(@Query('url') url = '') {
    if (!url) throw new BadRequestException('Falta el parametro url.');

    if (isFixed()) {
      try {
        const r = await safeFetch(url);
        return { status: r.status, body: r.body };
      } catch (e: any) {
        throw new BadRequestException(`URL rechazada: ${e.message}`);
      }
    }

    // Vulnerable: confia en la URL del usuario y sigue redirecciones.
    const res = await fetch(url, { redirect: 'follow' });
    const body = (await res.text()).slice(0, 8192);
    return { status: res.status, body };
  }
}
