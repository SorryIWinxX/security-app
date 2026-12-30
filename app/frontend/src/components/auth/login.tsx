import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Button, Container, Link, Paper, Stack, TextField, Typography } from '@mui/material';
import { useForm } from 'react-hook-form';
import { Link as RouterLink, useLocation } from 'react-router';
import { useLogIn, useSession } from '@/hooks/use-session';
import { type LoginFormValues, loginSchema } from '@/validations/login';

/** One login for everyone: the account decides which area it opens. */
export function LoginView() {
  const { expired } = useSession();
  const { search } = useLocation();
  const login = useLogIn();
  const { register, handleSubmit, formState } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });
  const { errors } = formState;
  const submit = handleSubmit((values) => {
    login.mutate(values);
  });

  return (
    <Container maxWidth="xs" sx={{ py: { xs: 4, md: 8 } }}>
      <Paper elevation={0} sx={{ p: { xs: 2.5, md: 4 } }}>
        <Stack component="form" noValidate spacing={2.5} onSubmit={(event) => void submit(event)}>
          <Typography variant="h3" component="h1">
            Ingresa a tu cuenta
          </Typography>
          {expired && login.error === null && (
            <Alert severity="info">Tu sesión terminó. Ingresa de nuevo para continuar.</Alert>
          )}
          {login.error !== null && <Alert severity="error">{login.error.message}</Alert>}
          <TextField
            {...register('email')}
            type="email"
            label="Correo"
            autoComplete="username"
            autoFocus
            error={errors.email !== undefined}
            helperText={errors.email?.message}
          />
          <TextField
            {...register('password')}
            type="password"
            label="Contraseña"
            autoComplete="current-password"
            error={errors.password !== undefined}
            helperText={errors.password?.message}
          />
          <Button type="submit" variant="contained" size="large" loading={login.isPending}>
            Ingresar
          </Button>
          <Typography>
            ¿Buscas empleo y no tienes cuenta?{' '}
            <Link component={RouterLink} to={{ pathname: '/registro', search }}>
              Regístrate gratis
            </Link>
          </Typography>
          <Typography variant="body2" color="textSecondary">
            Si eres una empresa, el administrador crea tu cuenta.
          </Typography>
        </Stack>
      </Paper>
    </Container>
  );
}
