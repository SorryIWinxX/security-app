import { request } from '@/services/http';

export function addApplication(candidateId: string, openingId: string): Promise<unknown> {
  return request('POST', '/applications', { body: { candidateId, openingId } });
}

export function acceptApplication(id: string): Promise<unknown> {
  return request('POST', `/applications/${id}/accept`);
}

export function rejectApplication(id: string): Promise<unknown> {
  return request('POST', `/applications/${id}/reject`);
}

export function presentApplication(id: string): Promise<unknown> {
  return request('POST', `/applications/${id}/present`);
}

export function withdrawApplication(id: string): Promise<unknown> {
  return request('POST', `/applications/${id}/withdraw`);
}
