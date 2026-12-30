export interface Candidate {
  readonly id: string;
  readonly name: string;
  readonly role: string;
  readonly summary: string;
  readonly city: string;
}

/** Why an action is not allowed and what to do about it, as decided by the server. */
export interface Block {
  readonly code: string;
  readonly message: string;
  readonly action: string;
  readonly applicationIds: readonly string[];
}

export interface Opening {
  readonly id: string;
  readonly title: string;
  readonly client: { readonly name: string };
}

export type OpeningOption = Opening & { readonly addBlock: Block | null };

export type ApplicationStatus = 'draft' | 'presented' | 'withdrawn' | 'submitted' | 'rejected';

export interface Application {
  readonly id: string;
  readonly status: ApplicationStatus;
  readonly opening: Opening;
  readonly updatedBy: { readonly name: string } | null;
  readonly updatedAt: string;
  readonly presentBlock: Block | null;
}

export interface CandidateProfile {
  readonly candidate: Candidate;
  readonly applications: readonly Application[];
  readonly openings: readonly OpeningOption[];
}
