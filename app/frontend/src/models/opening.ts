import type { Candidate } from '@/models/account';
import type { ApplicationStatus, Job } from '@/models/job';

export type OpeningStatus = 'open' | 'closed';

/** An opening as its company sees it. */
export type OwnOpening = Omit<Job, 'company' | 'companyDescription'> & {
  readonly status: OpeningStatus;
  readonly submitted: number;
  readonly applications: number;
};

export interface ReceivedApplication {
  readonly id: string;
  readonly status: ApplicationStatus;
  readonly createdAt: string;
  readonly applicant: Candidate & { readonly email: string | null };
}

export interface OpeningWithApplications {
  readonly opening: OwnOpening;
  readonly applications: readonly ReceivedApplication[];
}
