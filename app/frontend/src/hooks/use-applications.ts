import { useWrite } from '@/hooks/use-write';
import type { Application, Candidate, Opening } from '@/models/candidate';
import { addApplication, presentApplication, withdrawApplication } from '@/services/applications';

export function useAddApplication(candidate: Candidate) {
  return useWrite(
    (opening: Opening) => addApplication(candidate.id, opening.id),
    (opening) => `${candidate.name} was added to ${opening.title} as a draft.`,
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
