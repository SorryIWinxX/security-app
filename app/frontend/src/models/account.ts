export type Role = 'admin' | 'company' | 'candidate';

export interface Candidate {
  readonly name: string;
  readonly role: string;
  readonly summary: string;
  readonly city: string;
}

export interface Account {
  readonly id: string;
  readonly email: string;
  readonly role: Role;
  readonly company: { readonly name: string; readonly city: string; readonly description: string } | null;
  readonly candidate: Candidate | null;
  /** It still has the password that an admin gave it, so it can only change it. */
  readonly mustChangePassword: boolean;
}
