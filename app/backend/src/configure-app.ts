import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/** Settings shared by the real server and the integration tests. */
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      stopAtFirstError: true,
    }),
  );
  app.enableShutdownHooks();

  const openApi = new DocumentBuilder().setTitle('Candidate openings').setVersion('1.0.0').build();
  // Swagger UI at /api/docs and the schema at /api/docs-json.
  SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, openApi));
}
