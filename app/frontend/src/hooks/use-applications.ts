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
    (opening) => `${candidate.name} quedó en borrador para ${opening.title}.`,
  );
}

export function useAcceptApplication() {
  return useWrite(
    (application: Application) => acceptApplication(application.id),
    ({ opening }) => `Aceptada para ${opening.title}. Quedó en borrador.`,
  );
}

export function useRejectApplication() {
  return useWrite(
    (application: Application) => rejectApplication(application.id),
    ({ opening }) => `Rechazada para ${opening.title}.`,
  );
}

export function usePresentApplication() {
  return useWrite(
    (application: Application) => presentApplication(application.id),
    ({ opening }) => `Presentada a ${opening.client.name} para ${opening.title}.`,
  );
}

export function useWithdrawApplication() {
  return useWrite(
    (application: Application) => withdrawApplication(application.id),
    ({ opening }) => `Retirada de ${opening.title}.`,
  );
}
