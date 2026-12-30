import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Button, Paper, Stack, TextField } from '@mui/material';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { homeOf } from '@/components/auth/session-gate';
import { Page } from '@/components/ui/page';
import { useAccount, useChangePassword } from '@/hooks/use-session';
import { type ChangePasswordValues, changePasswordSchema } from '@/validations/password';

export function ChangePassword() {
  const { data: account } = useAccount();
  const navigate = useNavigate();
  const change = useChangePassword();
  const { register, handleSubmit, formState } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', password: '', repeated: '' },
  });
  const { errors } = formState;
  if (account === undefined) return null;
  const temporary = account.mustChangePassword;
  const submit = handleSubmit((values) => {
    change.mutate(values, { onSuccess: () => void navigate(homeOf(account), { replace: true }) });
  });
  const field = (name: keyof ChangePasswordValues, label: string, hint?: string) => ({
    ...register(name),
    type: 'password',
    label,
    autoComplete: name === 'currentPassword' ? 'current-password' : 'new-password',
    error: errors[name] !== undefined,
    helperText: errors[name]?.message ?? hint,
  });

  return (
    <Page title={temporary ? 'Crea tu contraseña' : 'Cambiar contraseña'} maxWidth="sm">
      <Paper elevation={0} sx={{ p: { xs: 2.5, md: 4 } }}>
        <Stack component="form" noValidate spacing={2.5} onSubmit={(event) => void submit(event)}>
          <Alert severity="info">
            {temporary
              ? 'Tu contraseña actual es temporal. Cámbiala para empezar a usar tu cuenta.'
              : 'Al cambiarla se cierran tus sesiones en otros dispositivos.'}
          </Alert>
          <TextField {...field('currentPassword', temporary ? 'Contraseña temporal' : 'Contraseña actual')} />
          <TextField {...field('password', 'Contraseña nueva', 'Al menos 12 caracteres.')} />
          <TextField {...field('repeated', 'Repite la contraseña nueva')} />
          <Button type="submit" variant="contained" size="large" loading={change.isPending}>
            Guardar contraseña
          </Button>
        </Stack>
      </Paper>
    </Page>
  );
}
