import type { CityCount, Job, JobPage, MyApplication } from '@/models/job';
import { request } from '@/services/http';
import type { ProfileFormValues, SignUpFormValues } from '@/validations/portal';

/** Names of the filters in both the page's URL and the API. */
export const JOB_FILTERS = ['search', 'city', 'workMode', 'contract', 'page'] as const;

/** Only the filters that the API knows, so a strange link does not get an error. */
export function jobQuery(params: URLSearchParams): string {
  const query = new URLSearchParams();
  for (const name of JOB_FILTERS) {
    const value = params.get(name)?.trim();
    if (value) query.set(name, value);
  }
  return query.toString();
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
