import type { Candidate } from '../candidates/candidate.entity';
import type { Opening } from '../openings/opening.entity';
import { type Application, isActive } from './application.entity';
import type { Block } from './block';

const STATUS_TEXT: Readonly<Record<Application['status'], string>> = {
  draft: 'en borrador',
  presented: 'presentada',
  withdrawn: 'retirada',
  submitted: 'pendiente de aceptar',
  rejected: 'rechazada',
};

function closedBlock(opening: Opening): Block | null {
  if (opening.status === 'open') return null;
  return {
    code: 'OPENING_CLOSED',
    message: `${opening.title} está cerrada.`,
    action: 'Elige una vacante abierta.',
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
    message: `${candidate.name} tiene una reserva con ${first.opening.client.name}.`,
    action: `Para liberar el perfil, retira esta postulación presentada: ${titles}.`,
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
        draft: `${candidate.name} ya tiene un borrador aquí.`,
        presented: `${candidate.name} ya se presentó aquí.`,
        submitted: `${candidate.name} ya se postuló aquí.`,
      }[active.status as 'draft' | 'presented' | 'submitted'],
      action: 'Continúa con la postulación que ya existe.',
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
      message: `Esta postulación ya está ${STATUS_TEXT[application.status]}.`,
      action: {
        presented: 'No hay nada más que hacer: el cliente ya la ve.',
        submitted: 'Acéptala primero.',
        withdrawn: 'Vuelve a añadir a la persona a la vacante.',
        rejected: 'Vuelve a añadir a la persona a la vacante.',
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
      message: `${candidate.name} necesita un resumen antes de presentarse.`,
      action: 'Escribe el resumen y vuelve a presentar.',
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
    message: `Esta postulación ya está ${STATUS_TEXT[application.status]}.`,
    action: 'No hay nada más que hacer.',
    applicationIds: [application.id],
  };
}

export function checkWithdraw(application: Application): Block | null {
  if (isActive(application)) return null;
  return {
    code: 'ALREADY_WITHDRAWN',
    message: `Esta postulación ya está ${STATUS_TEXT[application.status]}.`,
    action: 'No hay nada más que hacer.',
    applicationIds: [application.id],
  };
}
