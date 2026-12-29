import { BadRequestException, Controller, Header, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
// libxmljs2 0.37.0: binding a libxml2 real. Compila en Node 24 linux/arm64 y
// amd64 (prebuilds via node-pre-gyp; el Dockerfile incluye toolchain de respaldo).
import * as libxml from 'libxmljs2';
import { isFixed } from '../lab-mode';

/**
 * V04 - XXE (CWE-611). POST /cv/import  (Content-Type: application/xml)
 * Importa una "hoja de vida" en XML y devuelve el nombre leido.
 *
 * Modo vulnerable: parsea con `noent:true` + carga de DTD -> una entidad externa
 * `SYSTEM "file:///etc/passwd"` se expande con el contenido del archivo local.
 *
 * Modo fixed: rechaza cualquier DOCTYPE/entidad y parsea sin resolver entidades
 * externas (noent:false, nonet:true, dtdload:false).
 */
@Controller('cv')
export class CvController {
  @Post('import')
  @Header('Content-Type', 'application/json')
  importCv(@Req() req: Request) {
    const xml = (req as any).rawBody as string;
    if (!xml || typeof xml !== 'string') throw new BadRequestException('Cuerpo XML vacio.');

    if (isFixed()) {
      // El parser nunca resuelve entidades externas...
      const doc = libxml.parseXml(xml, {
        noent: false,
        noblanks: true,
        nonet: true,
        dtdload: false,
        dtdvalid: false,
        replaceEntities: false,
      } as any);
      // ...y ademas rechazamos de plano cualquier DOCTYPE.
      if (/<!DOCTYPE/i.test(xml) || /<!ENTITY/i.test(xml)) {
        throw new BadRequestException('DOCTYPE/ENTITY no permitido.');
      }
      const name = (doc.get('//name') as any)?.text() ?? '';
      return { name };
    }

    const doc = libxml.parseXml(xml, {
      noent: true, // expande entidades (incluye SYSTEM externas)
      dtdload: true,
      nonet: true, // no red, pero file:// local SI se resuelve
      replaceEntities: true,
    } as any);
    const name = (doc.get('//name') as any)?.text() ?? '';
    return { name };
  }
}
