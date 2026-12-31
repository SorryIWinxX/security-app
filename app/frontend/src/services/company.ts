import type { OpeningStatus, OpeningWithApplications, OwnOpening } from '@/models/opening';
import type { ApplicationStatus } from '@/models/job';
import { request } from '@/services/http';
import type { CompanyProfileValues, OpeningValues } from '@/validations/company';

export interface SavedId {
  readonly id: string;
}

const openingPath = (id: string): string => `/company/openings/${encodeURIComponent(id)}`;

export function getOwnOpenings(): Promise<OwnOpening[]> {
  return request('GET', '/company/openings');
}

export function getOwnOpening(id: string): Promise<OpeningWithApplications> {
  return request('GET', openingPath(id));
}

/** Without an id it publishes a new one. */
export function saveOpening(values: OpeningValues, id?: string): Promise<SavedId> {
  return id === undefined
    ? request('POST', '/company/openings', { body: values })
    : request('PUT', openingPath(id), { body: values });
}

export function setOpeningStatus(id: string, status: OpeningStatus): Promise<SavedId> {
  return request('PATCH', `${openingPath(id)}/status`, { body: { status } });
}

export function decideApplication(id: string, status: ApplicationStatus): Promise<unknown> {
  return request('PATCH', `/company/applications/${encodeURIComponent(id)}`, { body: { status } });
}

export function updateCompanyProfile(values: CompanyProfileValues): Promise<unknown> {
  return request('PUT', '/company/profile', { body: values });
}
