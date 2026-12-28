import { z } from 'zod';

export const summarySchema = z.object({
  summary: z
    .string()
    .trim()
    .min(1, 'Write a summary.')
    .max(2000, 'The summary can have 2000 characters at most.'),
});

export type SummaryFormValues = z.infer<typeof summarySchema>;
