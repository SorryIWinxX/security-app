import { z } from 'zod';
import { loginSchema } from '@/validations/login';

const text = (missing: string) =>
  z.string().trim().min(1, missing).max(100, 'Máximo 100 caracteres.');

export const profileSchema = z.object({
  name: text('Escribe tu nombre.'),
  role: text('Escribe el cargo que buscas.'),
  city: text('Escribe tu ciudad.'),
  summary: z.string().trim().max(2000, 'Máximo 2000 caracteres.'),
});

export type ProfileFormValues = z.infer<typeof profileSchema>;

export const signUpSchema = profileSchema.omit({ summary: true }).extend({
  email: loginSchema.shape.email,
  password: z
    .string()
    .min(12, 'Usa al menos 12 caracteres.')
    .max(128, 'La contraseña puede tener máximo 128 caracteres.'),
  acceptsDataPolicy: z.boolean().refine((accepted) => accepted, 'Debes aceptar la política para continuar.'),
});

export type SignUpFormValues = z.infer<typeof signUpSchema>;
