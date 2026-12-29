export interface Account {
  readonly id: string;
  readonly email: string;
  readonly role: 'recruiter' | 'admin';
  readonly recruiter: { readonly id: string; readonly name: string };
}
