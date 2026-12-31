import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Request } from 'express';
import type { User, UserRole } from './user.entity';

export const PUBLIC_KEY = 'public';
export const ROLES_KEY = 'roles';
export const TEMPORARY_PASSWORD_KEY = 'temporaryPassword';

/** What the guard leaves in the request once the token is valid. */
export type AuthenticatedRequest = Request & { user?: User };

/** Opens a route to anyone. Every other route needs a token. */
export const Public = () => SetMetadata(PUBLIC_KEY, true);

/** Limits a route to these roles. A route without it is only for admins: see `AuthGuard`. */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

/** Opens a route to an account that still has the password that an admin gave it. */
export const AllowTemporaryPassword = () => SetMetadata(TEMPORARY_PASSWORD_KEY, true);

function userOf(context: ExecutionContext): User {
  const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
  if (user === undefined) throw new Error('This decorator needs a route with a token.');
  return user;
}

/** The account that acts, taken from the token. */
export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext) =>
  userOf(context),
);

/** The company that acts. Its id never comes from the request, so nobody can ask for another. */
export const CurrentCompanyId = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const { companyId } = userOf(context);
  if (companyId === null) throw new Error('This route is only for companies.');
  return companyId;
});

/** The candidate that acts. Their id never comes from the request, so nobody can ask for another. */
export const CurrentCandidateId = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const { candidateId } = userOf(context);
  if (candidateId === null) throw new Error('This route is only for candidates.');
  return candidateId;
});
