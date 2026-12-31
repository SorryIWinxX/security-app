import type { AdminApplicant, AdminCompany, AdminOpening, CompanyAccess, Page } from '@/models/admin';
import type { OpeningStatus } from '@/models/opening';
import { request } from '@/services/http';
import type { CompanyValues, NewCompanyValues } from '@/validations/company';

export interface AdminLists {
  readonly companies: AdminCompany;
  readonly openings: AdminOpening;
  readonly applicants: AdminApplicant;
}

const path = (list: keyof AdminLists, id: string): string => `/admin/${list}/${encodeURIComponent(id)}`;

export function getList<Name extends keyof AdminLists>(
  name: Name,
  query: string,
): Promise<Page<AdminLists[Name]>> {
  return request('GET', `/admin/${name}?${query}`);
}

export function getCompany(id: string): Promise<AdminCompany> {
  return request('GET', path('companies', id));
}

export function createCompany(values: NewCompanyValues): Promise<CompanyAccess> {
  return request('POST', '/admin/companies', { body: values });
}

export function updateCompany(id: string, values: CompanyValues): Promise<unknown> {
  return request('PUT', path('companies', id), { body: values });
}

export function giveAccess(id: string, email: string): Promise<CompanyAccess> {
  return request('POST', `${path('companies', id)}/access`, { body: { email } });
}

export function setActive(list: 'companies' | 'applicants', id: string, active: boolean): Promise<unknown> {
  return request('PATCH', `${path(list, id)}/status`, { body: { active } });
}

export function setAnyOpeningStatus(id: string, status: OpeningStatus): Promise<unknown> {
  return request('PATCH', `${path('openings', id)}/status`, { body: { status } });
}
