import type { Candidate } from '../candidates/candidate.entity';
import type { Opening } from '../openings/opening.entity';
import type { Application } from './application.entity';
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
    ({ openingId, status }) => openingId === opening.id && status !== 'withdrawn',
  );
  if (active !== undefined) {
    return {
      code: 'ALREADY_ACTIVE',
      message:
        active.status === 'draft'
          ? `${candidate.name} already has a draft here.`
          : `${candidate.name} is already presented here.`,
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
      action:
        application.status === 'withdrawn'
          ? 'Add the candidate to the opening again.'
          : 'Nothing else to do: the client can see it.',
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

export function checkWithdraw(application: Application): Block | null {
  if (application.status !== 'withdrawn') return null;
  return {
    code: 'ALREADY_WITHDRAWN',
    message: 'This application was already withdrawn.',
    action: 'Nothing else to do.',
    applicationIds: [application.id],
  };
}
