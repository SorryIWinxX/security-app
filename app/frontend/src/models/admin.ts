import type { OpeningStatus } from '@/models/opening';

export interface Page<Item> {
  readonly items: readonly Item[];
  readonly total: number;
  readonly pageSize: number;
}

export interface AdminCompany {
  readonly id: string;
  readonly name: string;
  readonly nit: string | null;
  readonly city: string;
  readonly description: string;
  readonly active: boolean;
  readonly email: string | null;
  readonly openJobs: number;
}

/** The password comes only in this answer, once. */
export interface CompanyAccess {
  readonly id: string;
  readonly email: string;
  readonly temporaryPassword: string;
}

export interface AdminOpening {
  readonly id: string;
  readonly title: string;
  readonly city: string;
  readonly status: OpeningStatus;
  readonly publishedAt: string;
  readonly company: string;
  readonly companyActive: boolean;
}

export interface AdminApplicant {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly city: string;
  readonly active: boolean;
}
