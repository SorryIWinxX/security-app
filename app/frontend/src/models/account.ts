import type { Candidate } from '@/models/candidate';

export interface Account {
  readonly id: string;
  readonly email: string;
  readonly role: 'recruiter' | 'admin' | 'candidate';
  /** Only for staff. */
  readonly recruiter: { readonly id: string; readonly name: string } | null;
  /** Only for applicants. */
  readonly candidate: Candidate | null;
}
