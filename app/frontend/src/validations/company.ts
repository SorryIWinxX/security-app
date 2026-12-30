import { z } from 'zod';
import type { Contract, WorkMode } from '@/models/job';
import { loginSchema } from '@/validations/login';

const text = (missing: string) => z.string().trim().min(1, missing).max(100, 'Máximo 100 caracteres.');

const salary = z
  .string()
  .trim()
  .regex(/^\d{0,9}$/, 'Escribe solo números, sin puntos.')
  .transform((value) => (Number(value) === 0 ? null : Number(value)));

export const openingSchema = z
  .object({
    title: text('Escribe el cargo.'),
    city: text('Escribe la ciudad.'),
    workMode: z.enum(['onsite', 'hybrid', 'remote'] satisfies WorkMode[]),
    contract: z.enum(['indefinite', 'fixed_term', 'services', 'apprenticeship'] satisfies Contract[]),
    salaryMin: salary,
    salaryMax: salary,
    description: z
      .string()
      .trim()
      .min(20, 'Describe el trabajo en al menos 20 caracteres.')
      .max(5000, 'Máximo 5000 caracteres.'),
  })
  .refine(({ salaryMin, salaryMax }) => salaryMin === null || salaryMax === null || salaryMin <= salaryMax, {
    path: ['salaryMax'],
    error: 'No puede ser menor que el mínimo.',
  });

export type OpeningInput = z.input<typeof openingSchema>;
export type OpeningValues = z.output<typeof openingSchema>;

export const companyProfileSchema = z.object({
  city: text('Escribe la ciudad.'),
  description: z.string().trim().max(2000, 'Máximo 2000 caracteres.'),
});

export type CompanyProfileValues = z.infer<typeof companyProfileSchema>;

export const companySchema = companyProfileSchema.extend({
  name: text('Escribe el nombre de la empresa.'),
  nit: z.string().trim().regex(/^\d{9}-\d$/, 'Escríbelo así: 900123456-7.'),
});

export type CompanyValues = z.infer<typeof companySchema>;

export const accessSchema = loginSchema.pick({ email: true });

export type AccessValues = z.infer<typeof accessSchema>;

export const newCompanySchema = companySchema.extend(accessSchema.shape);

export type NewCompanyValues = z.infer<typeof newCompanySchema>;
