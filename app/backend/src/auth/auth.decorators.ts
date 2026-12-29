import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Request } from 'express';
import type { User, UserRole } from './user.entity';

export const PUBLIC_KEY = 'public';
export const ROLES_KEY = 'roles';

/** What the guard leaves in the request once the token is valid. */
export type AuthenticatedRequest = Request & { user?: User };

/** Opens a route to anyone. Every other route needs a token. */
export const Public = () => SetMetadata(PUBLIC_KEY, true);

/** Limits a route to these roles. */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

/** The account that acts, taken from the token. */
export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
  if (user === undefined) throw new Error('CurrentUser needs a route with a token.');
  return user;
});
