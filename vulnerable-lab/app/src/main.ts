import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Request, Response, NextFunction } from 'express';
import * as express from 'express';
import { AppModule } from './app.module';
import { getLabMode, isFixed } from './lab-mode';
import { labLog } from './common/logger';

async function main(): Promise<void> {
  const mode = getLabMode(); // lanza y aborta si LAB_MODE no es valido
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: true });
  app.setGlobalPrefix('api');

  // Cuerpo XML crudo para /api/cv/import (V04).
  app.use(
    express.text({ type: ['application/xml', 'text/xml', 'application/*+xml'], limit: '1mb' }),
  );
  app.use((req: Request & { rawBody?: string }, _res: Response, next: NextFunction) => {
    if (typeof req.body === 'string') req.rawBody = req.body;
    next();
  });

  // BONUS - CORS. Modo vulnerable: refleja cualquier Origin con credenciales.
  // Modo fixed: lista blanca estricta.
  app.use((req: Request, res: Response, next: NextFunction) => {
    const origin = req.header('origin');
    if (!origin) return next();
    if (isFixed()) {
      const allowed = ['http://127.0.0.1:4001', 'http://localhost:4001'];
      if (allowed.includes(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
      }
    } else {
      res.setHeader('Access-Control-Allow-Origin', origin); // refleja CUALQUIER origen
      res.setHeader('Access-Control-Allow-Credentials', 'true');
    }
    next();
  });

  const port = Number(process.env.PORT ?? 4000);
  // Dentro del contenedor escucha en 0.0.0.0; la exposicion al host es SOLO
  // 127.0.0.1 via el publish de docker-compose. En local, exporte HOST=127.0.0.1.
  const host = process.env.HOST ?? '0.0.0.0';
  await app.listen(port, host);
  labLog('log', `laboratorio en modo ${mode} escuchando en el puerto ${port}`);
}

void main();
