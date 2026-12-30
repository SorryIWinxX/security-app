import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Request } from 'express';
import type { User, UserRole } from './user.entity';

export const PUBLIC_KEY = 'public';
export const ROLES_KEY = 'roles';

/** What the guard leaves in the request once the token is valid. */
export type AuthenticatedRequest = Request & { user?: User };

/** Opens a route to anyone. Every other route needs a token. */
export const Public = () => SetMetadata(PUBLIC_KEY, true);

/** Limits a route to these roles. A route without it is only for staff: see `AuthGuard`. */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

function userOf(context: ExecutionContext): User {
  const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
  if (user === undefined) throw new Error('This decorator needs a route with a token.');
  return user;
}

/** The account that acts, taken from the token. */
export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext) =>
  userOf(context),
);

/** The recruiter that acts. Only for routes of staff. */
export const CurrentRecruiterId = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const { recruiterId } = userOf(context);
  if (recruiterId === null) throw new Error('This route is only for recruiters.');
  return recruiterId;
});

/** The candidate that acts. Their id never comes from the request, so nobody can ask for another. */
export const CurrentCandidateId = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const { candidateId } = userOf(context);
  if (candidateId === null) throw new Error('This route is only for candidates.');
  return candidateId;
});
