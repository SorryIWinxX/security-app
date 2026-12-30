import { CONTRACT_LABELS, type CityCount, type Job, type JobPage, type MyApplication, WORK_MODE_LABELS } from '@/models/job';
import { request } from '@/services/http';
import type { ProfileFormValues, SignUpFormValues } from '@/validations/portal';

/** Names of the filters in both the page's URL and the API. */
export const JOB_FILTERS = ['search', 'city', 'workMode', 'contract', 'page'] as const;

const VALID: Readonly<Record<(typeof JOB_FILTERS)[number], (value: string) => boolean>> = {
  search: (value) => value.length <= 100,
  city: (value) => value.length <= 100,
  workMode: (value) => Object.hasOwn(WORK_MODE_LABELS, value),
  contract: (value) => Object.hasOwn(CONTRACT_LABELS, value),
  page: (value) => /^[1-9]\d{0,2}$/.test(value),
};

/** Only the filters that the API accepts, so an old or broken link still shows jobs. */
export function validFilters(params: URLSearchParams): URLSearchParams {
  const valid = new URLSearchParams();
  for (const name of JOB_FILTERS) {
    const value = params.get(name)?.trim();
    if (value && VALID[name](value)) valid.set(name, value);
  }
  return valid;
}

export function searchJobs(query: string): Promise<JobPage> {
  return request('GET', `/jobs?${query}`);
}

export function getJob(id: string): Promise<Job> {
  return request('GET', `/jobs/${encodeURIComponent(id)}`);
}

export function getCities(): Promise<CityCount[]> {
  return request('GET', '/jobs/cities');
}

export function signUp(values: SignUpFormValues): Promise<{ readonly accessToken: string }> {
  return request('POST', '/auth/signup', { body: values });
}

export function updateProfile(profile: ProfileFormValues): Promise<unknown> {
  return request('PUT', '/me/profile', { body: profile });
}

export function getMyApplications(): Promise<MyApplication[]> {
  return request('GET', '/me/applications');
}

export function applyTo(openingId: string): Promise<unknown> {
  return request('POST', '/me/applications', { body: { openingId } });
}

export function withdrawMine(id: string): Promise<unknown> {
  return request('POST', `/me/applications/${encodeURIComponent(id)}/withdraw`);
}

export function getMyData(): Promise<unknown> {
  return request('GET', '/me/data');
}

export function deleteAccount(password: string): Promise<unknown> {
  return request('DELETE', '/me', { body: { password } });
}
