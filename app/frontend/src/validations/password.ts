import { z } from 'zod';
import { loginSchema } from '@/validations/login';

export const newPassword = z
  .string()
  .min(12, 'Usa al menos 12 caracteres.')
  .max(128, 'La contraseña puede tener máximo 128 caracteres.');

export const changePasswordSchema = z
  .object({ currentPassword: loginSchema.shape.password, password: newPassword, repeated: z.string() })
  .refine(({ password, repeated }) => password === repeated, {
    path: ['repeated'],
    error: 'Las contraseñas no coinciden.',
  });

export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
