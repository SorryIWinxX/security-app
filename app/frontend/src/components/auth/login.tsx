import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Button, Container, Paper, Stack, TextField, Typography } from '@mui/material';
import { useForm } from 'react-hook-form';
import logo from '@/assets/logo.svg';
import { useLogIn } from '@/hooks/use-session';
import { type LoginFormValues, loginSchema } from '@/validations/login';

/** Shown instead of any page without a session, so the URL is still there after the login. */
export function LoginView({ expired }: { readonly expired: boolean }) {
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
    <Container component="main" maxWidth="xs" sx={{ py: { xs: 4, md: 10 } }}>
      <Paper elevation={0} sx={{ p: { xs: 2.5, md: 4 } }}>
        <Stack component="form" noValidate spacing={2.5} onSubmit={(event) => void submit(event)}>
          <img src={logo} alt="" width={27} height={44} />
          <Typography variant="h3" component="h1">
            Log in to Candidate openings
          </Typography>
          {expired && login.error === null && (
            <Alert severity="info">Your session ended. Log in again to continue.</Alert>
          )}
          {login.error !== null && <Alert severity="error">{login.error.message}</Alert>}
          <TextField
            {...register('email')}
            type="email"
            label="Email"
            autoComplete="username"
            autoFocus
            error={errors.email !== undefined}
            helperText={errors.email?.message}
          />
          <TextField
            {...register('password')}
            type="password"
            label="Password"
            autoComplete="current-password"
            error={errors.password !== undefined}
            helperText={errors.password?.message}
          />
          <Button type="submit" variant="contained" size="large" loading={login.isPending}>
            Log in
          </Button>
        </Stack>
      </Paper>
    </Container>
  );
}
