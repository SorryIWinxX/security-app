import { z } from 'zod';

export const summarySchema = z.object({
  summary: z
    .string()
    .trim()
    .min(1, 'Escribe un resumen.')
    .max(2000, 'El resumen puede tener máximo 2000 caracteres.'),
});

export type SummaryFormValues = z.infer<typeof summarySchema>;
