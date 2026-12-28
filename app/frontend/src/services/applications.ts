import { request } from '@/services/http';

export function addApplication(
  candidateId: string,
  openingId: string,
  recruiterId: string,
): Promise<unknown> {
  return request('POST', '/applications', { body: { candidateId, openingId }, recruiterId });
}

export function presentApplication(id: string, recruiterId: string): Promise<unknown> {
  return request('POST', `/applications/${id}/present`, { recruiterId });
}

export function withdrawApplication(id: string, recruiterId: string): Promise<unknown> {
  return request('POST', `/applications/${id}/withdraw`, { recruiterId });
}
