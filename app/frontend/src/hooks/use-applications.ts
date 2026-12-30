import { useWrite } from '@/hooks/use-write';
import type { Application, Candidate, Opening } from '@/models/candidate';
import {
  acceptApplication,
  addApplication,
  presentApplication,
  rejectApplication,
  withdrawApplication,
} from '@/services/applications';

export function useAddApplication(candidate: Candidate) {
  return useWrite(
    (opening: Opening) => addApplication(candidate.id, opening.id),
    (opening) => `${candidate.name} was added to ${opening.title} as a draft.`,
  );
}

export function useAcceptApplication() {
  return useWrite(
    (application: Application) => acceptApplication(application.id),
    ({ opening }) => `Accepted for ${opening.title} as a draft.`,
  );
}

export function useRejectApplication() {
  return useWrite(
    (application: Application) => rejectApplication(application.id),
    ({ opening }) => `Rejected for ${opening.title}.`,
  );
}

export function usePresentApplication() {
  return useWrite(
    (application: Application) => presentApplication(application.id),
    ({ opening }) => `Presented to ${opening.client.name} for ${opening.title}.`,
  );
}

export function useWithdrawApplication() {
  return useWrite(
    (application: Application) => withdrawApplication(application.id),
    ({ opening }) => `Withdrawn from ${opening.title}.`,
  );
}
