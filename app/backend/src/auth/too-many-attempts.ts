import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException } from '@nestjs/common';
import type { Response } from 'express';

export class TooManyAttemptsException extends HttpException {
  constructor(
    readonly retryAfter: number,
    message = 'Demasiados intentos fallidos.',
  ) {
    const minutes = Math.ceil(retryAfter / 60);
    super(
      {
        statusCode: 429,
        message,
        action: `Inténtalo de nuevo en ${String(minutes)} ${minutes === 1 ? 'minuto' : 'minutos'}.`,
      },
      429,
    );
  }
}

/** Adds the standard `Retry-After` header, which an exception cannot set by itself. */
@Catch(TooManyAttemptsException)
export class TooManyAttemptsFilter implements ExceptionFilter<TooManyAttemptsException> {
  catch(exception: TooManyAttemptsException, host: ArgumentsHost): void {
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(exception.getStatus())
      .set('Retry-After', String(exception.retryAfter))
      .json(exception.getResponse());
  }
}
