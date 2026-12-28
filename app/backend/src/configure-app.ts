import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';

const DOCS_PATH = 'api/docs';

/**
 * SHA-256 of an empty text. MUI adds an empty <style> and fills it from JavaScript, which the
 * policy allows; this lets the empty element in without opening the door to inline styles.
 */
const EMPTY_STYLE = "'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='";

/** Only what the app loads: everything comes from this server. */
const CONTENT_SECURITY_POLICY = {
  useDefaults: false,
  directives: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'"],
    styleSrc: ["'self'", EMPTY_STYLE],
    // The build puts small images and fonts inside the files that use them.
    imgSrc: ["'self'", 'data:'],
    fontSrc: ["'self'", 'data:'],
    objectSrc: ["'none'"],
    baseUri: ["'none'"],
    formAction: ["'self'"],
    frameAncestors: ["'none'"],
  },
};

/** Settings shared by the real server and the integration tests. */
export function configureApp(app: NestExpressApplication): void {
  app.set('trust proxy', trustedProxyHops());
  setSecurityHeaders(app);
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

  const openApi = new DocumentBuilder()
    .setTitle('Candidate openings')
    .setVersion('1.0.0')
    .addBearerAuth()
    .addSecurityRequirements('bearer')
    .build();
  // Swagger UI at /api/docs and the schema at /api/docs-json.
  SwaggerModule.setup(DOCS_PATH, app, () => SwaggerModule.createDocument(app, openApi));
}

/**
 * Proxies in front of the server. The default is 0: anyone can write `X-Forwarded-For`, and
 * believing it would give an attacker a new address, and new login attempts, on each request.
 */
function trustedProxyHops(): number {
  const hops = Number(process.env.TRUST_PROXY_HOPS ?? 0);
  if (!Number.isInteger(hops) || hops < 0) throw new Error('TRUST_PROXY_HOPS must be 0 or more.');
  return hops;
}

function setSecurityHeaders(app: NestExpressApplication): void {
  const { directives } = CONTENT_SECURITY_POLICY;
  app.use(helmet({ contentSecurityPolicy: CONTENT_SECURITY_POLICY }));
  // Swagger UI has inline styles in its page. The app itself does not get this exception.
  app.use(
    `/${DOCS_PATH}`,
    helmet.contentSecurityPolicy({
      useDefaults: false,
      directives: { ...directives, styleSrc: ["'self'", "'unsafe-inline'"] },
    }),
  );
  // Answers have personal data or tokens: no browser or proxy keeps a copy.
  app.use('/api', (_request: Request, response: Response, next: NextFunction) => {
    response.set('Cache-Control', 'no-store');
    next();
  });
}
