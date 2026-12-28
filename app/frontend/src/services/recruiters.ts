import type { Recruiter } from '@/models/recruiter';
import { request } from '@/services/http';

export function getRecruiters(): Promise<Recruiter[]> {
  return request('GET', '/recruiters');
}
