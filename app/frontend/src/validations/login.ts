import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().pipe(z.email('Escribe un correo válido.')),
  password: z
    .string()
    .min(1, 'Escribe tu contraseña.')
    .max(128, 'La contraseña puede tener máximo 128 caracteres.'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;
