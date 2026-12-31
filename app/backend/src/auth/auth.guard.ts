import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type AuthenticatedRequest, PUBLIC_KEY, ROLES_KEY, TEMPORARY_PASSWORD_KEY } from './auth.decorators';
import { AuthService } from './auth.service';
import type { UserRole } from './user.entity';

/** Who can use a route that does not say it. A new route is never open to others by mistake. */
const DEFAULT_ROLES: readonly UserRole[] = ['admin'];

/**
 * Runs before every route. It denies by default: a new route needs a token unless it says
 * `@Public()`, and an admin unless it says `@Roles()`. The role comes from the database, not from the
 * token, so a change applies at once.
 *
 * @author Daniel Fernando La Rotta Peña
 * @version 2026-12-28
 * @since 1.0.0
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean | undefined>(PUBLIC_KEY, targets)) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = /^Bearer (\S+)$/i.exec(request.headers.authorization ?? '')?.[1];
    const user = token === undefined ? null : await this.auth.userOf(token);
    if (user === null) throw new UnauthorizedException('Ingresa para continuar.');
    request.user = user;

    const roles =
      this.reflector.getAllAndOverride<readonly UserRole[] | undefined>(ROLES_KEY, targets) ??
      DEFAULT_ROLES;
    if (!roles.includes(user.role)) {
      throw new ForbiddenException('Tu cuenta no puede hacer esto.');
    }
    if (
      user.mustChangePassword &&
      !this.reflector.getAllAndOverride<boolean | undefined>(TEMPORARY_PASSWORD_KEY, targets)
    ) {
      throw new ForbiddenException('Cambia tu contraseña temporal para continuar.');
    }
    return true;
  }
}
