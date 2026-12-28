import { useRecruiter } from '@/hooks/use-recruiter';
import { useWrite } from '@/hooks/use-write';
import type { Application, Candidate, Opening } from '@/models/candidate';
import { addApplication, presentApplication, withdrawApplication } from '@/services/applications';

export function useAddApplication(candidate: Candidate) {
  const { recruiterId } = useRecruiter();
  return useWrite(
    (opening: Opening) => addApplication(candidate.id, opening.id, recruiterId),
    (opening) => `${candidate.name} was added to ${opening.title} as a draft.`,
  );
}

export function usePresentApplication() {
  const { recruiterId } = useRecruiter();
  return useWrite(
    (application: Application) => presentApplication(application.id, recruiterId),
    ({ opening }) => `Presented to ${opening.client.name} for ${opening.title}.`,
  );
}

export function useWithdrawApplication() {
  const { recruiterId } = useRecruiter();
  return useWrite(
    (application: Application) => withdrawApplication(application.id, recruiterId),
    ({ opening }) => `Withdrawn from ${opening.title}.`,
  );
}
