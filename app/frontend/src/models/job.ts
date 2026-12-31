import type { ChipProps } from '@mui/material';

export type WorkMode = 'onsite' | 'hybrid' | 'remote';
export type Contract = 'indefinite' | 'fixed_term' | 'services' | 'apprenticeship';

export interface Job {
  readonly id: string;
  readonly title: string;
  readonly company: string;
  readonly companyDescription: string;
  readonly city: string;
  readonly workMode: WorkMode;
  readonly contract: Contract;
  readonly salaryMin: number | null;
  readonly salaryMax: number | null;
  readonly description: string;
  readonly publishedAt: string;
}

export interface JobPage {
  readonly items: readonly Job[];
  readonly total: number;
  readonly pageSize: number;
}

export interface CityCount {
  readonly city: string;
  readonly jobs: number;
}

export type ApplicationStatus = 'submitted' | 'in_process' | 'hired' | 'rejected' | 'withdrawn';

/** The statuses in the company's words. */
export const RECEIVED_STATUS: Readonly<Record<ApplicationStatus, { label: string; color: ChipProps['color'] }>> = {
  submitted: { label: 'Sin revisar', color: 'info' },
  in_process: { label: 'En proceso', color: 'warning' },
  hired: { label: 'Contratada', color: 'success' },
  rejected: { label: 'Descartada', color: 'default' },
  withdrawn: { label: 'Retirada', color: 'default' },
};

export interface MyApplication {
  readonly id: string;
  readonly status: ApplicationStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly job: Pick<Job, 'id' | 'title' | 'company' | 'city'>;
}

export const WORK_MODE_LABELS: Readonly<Record<WorkMode, string>> = {
  onsite: 'Presencial',
  hybrid: 'Híbrido',
  remote: 'Remoto',
};

export const CONTRACT_LABELS: Readonly<Record<Contract, string>> = {
  indefinite: 'Término indefinido',
  fixed_term: 'Término fijo',
  services: 'Prestación de servicios',
  apprenticeship: 'Aprendizaje',
};

const pesos = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

export function salaryText({ salaryMin, salaryMax }: Pick<Job, 'salaryMin' | 'salaryMax'>): string {
  const [low, high] = [salaryMin ?? salaryMax, salaryMax ?? salaryMin];
  if (low === null || high === null) return 'Salario a convenir';
  return low === high ? pesos.format(low) : `${pesos.format(low)} a ${pesos.format(high)}`;
}

/** "hoy", "ayer", "hace 5 días". */
export function publishedText(publishedAt: string): string {
  const days = Math.floor((Date.now() - new Date(publishedAt).getTime()) / 86_400_000);
  return `Publicada ${new Intl.RelativeTimeFormat('es', { numeric: 'auto' }).format(-Math.max(days, 0), 'day')}`;
}
