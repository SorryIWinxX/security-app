import { ConsoleLogger, type LogLevel } from '@nestjs/common';
import { redact } from './redact';

/**
 * Nest's logger without personal data or secrets. Every level ends in these two methods, so no
 * level can skip the redaction.
 *
 * @author Daniel Fernando La Rotta Peña
 * @version 2026-12-28
 * @since 1.0.0
 */
export class SafeLogger extends ConsoleLogger {
  protected override printMessages(
    messages: unknown[],
    context?: string,
    logLevel?: LogLevel,
    writeStreamType?: 'stdout' | 'stderr',
    errorStack?: unknown,
  ): void {
    super.printMessages(
      messages.map((message) => redact(message)),
      context === undefined ? undefined : String(redact(context)),
      logLevel,
      writeStreamType,
      redact(errorStack),
    );
  }

  protected override printStackTrace(stack: string): void {
    super.printStackTrace(stack && String(redact(stack)));
  }
}
