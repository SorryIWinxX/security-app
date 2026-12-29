import { BadRequestException, Controller, Get, Header, NotFoundException, Query } from '@nestjs/common';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { isFixed } from '../lab-mode';

const CV_DIR = process.env.CV_DIR ?? path.resolve(__dirname, '../../data/cv');

/**
 * V06 - Path traversal (CWE-22). GET /files?file=nombre.txt
 * Descarga una hoja de vida del directorio de CVs.
 *
 * Modo vulnerable: concatena el nombre -> `../../../../etc/passwd` escapa el
 * directorio.
 * Modo fixed: normaliza, resuelve symlinks con realpath y exige que el archivo
 * quede DENTRO de CV_DIR. Cubre rutas codificadas (%2e), absolutas y symlinks.
 */
@Controller('files')
export class FilesController {
  @Get()
  @Header('Content-Type', 'text/plain; charset=utf-8')
  read(@Query('file') file = ''): string {
    if (!file) throw new BadRequestException('Falta el parametro file.');

    if (!isFixed()) {
      // Concatenacion directa: sin saneamiento.
      const target = path.join(CV_DIR, file);
      try {
        return fs.readFileSync(target, 'utf8');
      } catch {
        throw new NotFoundException('No se encontro el archivo.');
      }
    }

    // FIXED. Express ya decodifica %2e, pero normalizamos de nuevo por si acaso.
    // Una secuencia %xx mal formada hace lanzar a decodeURIComponent: se traduce
    // a 400 (peticion invalida), no a un 500 sin controlar.
    let decoded: string;
    try {
      decoded = decodeURIComponent(file);
    } catch {
      throw new BadRequestException('Parametro file mal codificado.');
    }
    const resolved = path.resolve(CV_DIR, decoded); // rutas absolutas caen fuera de la base
    const baseReal = fs.realpathSync(CV_DIR);
    let real: string;
    try {
      real = fs.realpathSync(resolved); // sigue symlinks al destino real
    } catch {
      throw new NotFoundException('No se encontro el archivo.');
    }
    const rel = path.relative(baseReal, real);
    if (rel.startsWith('..') || path.isAbsolute(rel)) {
      throw new BadRequestException('Ruta fuera del directorio permitido.');
    }
    return fs.readFileSync(real, 'utf8');
  }
}
