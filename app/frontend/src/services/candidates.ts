import type { Candidate, CandidateProfile } from '@/models/candidate';
import { request } from '@/services/http';

export function searchCandidates(search: string): Promise<Candidate[]> {
  return request('GET', `/candidates?${new URLSearchParams({ search }).toString()}`);
}

export function getCandidateProfile(id: string): Promise<CandidateProfile> {
  return request('GET', `/candidates?${new URLSearchParams({ id }).toString()}`);
}

export function updateSummary(id: string, summary: string): Promise<Candidate> {
  return request('PATCH', `/candidates/${encodeURIComponent(id)}/summary`, { body: { summary } });
}
