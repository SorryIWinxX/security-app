import type { Candidate } from '../candidates/candidate.entity';
import type { Opening } from '../openings/opening.entity';
import { type Application, isActive } from './application.entity';
import type { Block } from './block';

function closedBlock(opening: Opening): Block | null {
  if (opening.status === 'open') return null;
  return {
    code: 'OPENING_CLOSED',
    message: `${opening.title} is closed.`,
    action: 'Choose an opening that is still open.',
    applicationIds: [],
  };
}

function reservedBlock(
  candidate: Candidate,
  opening: Opening,
  applications: readonly Application[],
): Block | null {
  const reserving = applications.filter(
    ({ status, opening: other }) => status === 'presented' && other.clientId !== opening.clientId,
  );
  const [first] = reserving;
  if (first === undefined) return null;
  const titles = reserving.map((application) => application.opening.title).join(', ');
  return {
    code: 'RESERVED',
    message: `${candidate.name} is reserved for ${first.opening.client.name}.`,
    action: `To free them, withdraw their presented application: ${titles}.`,
    applicationIds: reserving.map(({ id }) => id),
  };
}

/**
 * Decides whether a candidate can be added to an opening. The profile shows this answer and the
 * server repeats it under a lock before saving, so both always give the same reason.
 *
 * @param candidate Candidate to add.
 * @param opening Target opening.
 * @param applications Every application of the candidate, with opening and client.
 * @returns The first reason that blocks it, or null if it is allowed.
 *
 * @author Daniel Fernando La Rotta Peña
 * @version 2026-12-25
 * @since 1.0.0
 */
export function checkAdd(
  candidate: Candidate,
  opening: Opening,
  applications: readonly Application[],
): Block | null {
  const closed = closedBlock(opening);
  if (closed !== null) return closed;
  const active = applications.find(
    (application) => application.openingId === opening.id && isActive(application),
  );
  if (active !== undefined) {
    return {
      code: 'ALREADY_ACTIVE',
      message: {
        draft: `${candidate.name} already has a draft here.`,
        presented: `${candidate.name} is already presented here.`,
        submitted: `${candidate.name} already applied here.`,
      }[active.status as 'draft' | 'presented' | 'submitted'],
      action: 'Continue with the existing application.',
      applicationIds: [active.id],
    };
  }
  return reservedBlock(candidate, opening, applications);
}

/**
 * Decides whether an application can be presented to its client.
 *
 * @param candidate Candidate of the application.
 * @param application Application to present.
 * @param applications Every application of the candidate, with opening and client.
 * @returns The first reason that blocks it, or null if it is allowed.
 *
 * @author Daniel Fernando La Rotta Peña
 * @version 2026-12-25
 * @since 1.0.0
 */
export function checkPresent(
  candidate: Candidate,
  application: Application,
  applications: readonly Application[],
): Block | null {
  if (application.status !== 'draft') {
    return {
      code: 'NOT_A_DRAFT',
      message: `This application is already ${application.status}.`,
      action: {
        presented: 'Nothing else to do: the client can see it.',
        submitted: 'Accept it first.',
        withdrawn: 'Add the candidate to the opening again.',
        rejected: 'Add the candidate to the opening again.',
      }[application.status],
      applicationIds: [application.id],
    };
  }
  const blocked =
    closedBlock(application.opening) ?? reservedBlock(candidate, application.opening, applications);
  if (blocked !== null) return blocked;
  if (candidate.summary.trim() === '') {
    return {
      code: 'SUMMARY_MISSING',
      message: `${candidate.name} needs a summary before being presented.`,
      action: 'Write the summary, then present again.',
      applicationIds: [],
    };
  }
  return null;
}

/** Accepting makes a draft, so the rules of a draft apply: open, and not reserved elsewhere. */
export function checkAccept(
  candidate: Candidate,
  application: Application,
  applications: readonly Application[],
): Block | null {
  return (
    checkReject(application) ??
    closedBlock(application.opening) ??
    reservedBlock(candidate, application.opening, applications)
  );
}

export function checkReject(application: Application): Block | null {
  if (application.status === 'submitted') return null;
  return {
    code: 'NOT_SUBMITTED',
    message: `This application is already ${application.status}.`,
    action: 'Nothing else to do.',
    applicationIds: [application.id],
  };
}

export function checkWithdraw(application: Application): Block | null {
  if (isActive(application)) return null;
  return {
    code: 'ALREADY_WITHDRAWN',
    message: `This application was already ${application.status}.`,
    action: 'Nothing else to do.',
    applicationIds: [application.id],
  };
}
