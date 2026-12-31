import { useQuery } from '@tanstack/react-query';
import { useWrite } from '@/hooks/use-write';
import { type ApplicationStatus, RECEIVED_STATUS } from '@/models/job';
import type { OwnOpening, ReceivedApplication } from '@/models/opening';
import {
  decideApplication,
  getOwnOpening,
  getOwnOpenings,
  saveOpening,
  setOpeningStatus,
  updateCompanyProfile,
} from '@/services/company';
import type { CompanyProfileValues, OpeningValues } from '@/validations/company';

export function useOwnOpenings() {
  return useQuery({ queryKey: ['company', 'openings'], queryFn: getOwnOpenings });
}

export function useOwnOpening(id: string) {
  return useQuery({ queryKey: ['company', 'openings', id], queryFn: () => getOwnOpening(id) });
}

export function useSaveOpening(id?: string) {
  return useWrite(
    (values: OpeningValues) => saveOpening(values, id),
    ({ title }) => (id === undefined ? `Publicaste ${title}.` : `Guardaste los cambios de ${title}.`),
  );
}

export function useToggleOpening() {
  return useWrite(
    ({ id, status }: OwnOpening) => setOpeningStatus(id, status === 'open' ? 'closed' : 'open'),
    ({ title, status }) => (status === 'open' ? `Cerraste ${title}.` : `${title} vuelve a estar publicada.`),
  );
}

interface Decision {
  readonly application: ReceivedApplication;
  readonly status: ApplicationStatus;
}

export function useDecide() {
  return useWrite(
    ({ application, status }: Decision) => decideApplication(application.id, status),
    ({ application, status }) => `${application.applicant.name}: ${RECEIVED_STATUS[status].label.toLowerCase()}.`,
  );
}

export function useUpdateCompanyProfile() {
  return useWrite(
    (values: CompanyProfileValues) => updateCompanyProfile(values),
    () => 'Datos de la empresa guardados.',
  );
}
