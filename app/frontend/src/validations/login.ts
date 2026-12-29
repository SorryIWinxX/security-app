import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().pipe(z.email('Write a valid email.')),
  password: z
    .string()
    .min(1, 'Write your password.')
    .max(128, 'The password can have 128 characters at most.'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;
