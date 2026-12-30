import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Button,
  Checkbox,
  Container,
  FormControl,
  FormControlLabel,
  FormHelperText,
  Link,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useForm } from 'react-hook-form';
import { Link as RouterLink, useLocation } from 'react-router';
import { useSignUp } from '@/hooks/use-portal';
import { type SignUpFormValues, signUpSchema } from '@/validations/portal';

const FIELDS = [
  { name: 'name', label: 'Nombre completo', type: 'text', autoComplete: 'name', hint: undefined },
  { name: 'role', label: 'Cargo que buscas', type: 'text', autoComplete: 'organization-title', hint: 'Por ejemplo, auxiliar contable.' },
  { name: 'city', label: 'Ciudad', type: 'text', autoComplete: 'address-level2', hint: undefined },
  { name: 'email', label: 'Correo', type: 'email', autoComplete: 'username', hint: undefined },
  { name: 'password', label: 'Contraseña', type: 'password', autoComplete: 'new-password', hint: 'Al menos 12 caracteres.' },
] as const;

export function SignUpView() {
  const { search } = useLocation();
  const signUp = useSignUp();
  const { register, handleSubmit, formState } = useForm<SignUpFormValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: '', role: '', city: '', email: '', password: '', acceptsDataPolicy: false },
  });
  const { errors } = formState;
  const submit = handleSubmit((values) => {
    signUp.mutate(values);
  });

  return (
    <Container maxWidth="sm" sx={{ py: { xs: 4, md: 8 } }}>
      <Paper variant="outlined" sx={{ p: { xs: 2.5, md: 4 } }}>
        <Stack component="form" noValidate spacing={2.5} onSubmit={(event) => void submit(event)}>
          <Typography variant="h2" component="h1">
            Crea tu cuenta de aspirante
          </Typography>
          {signUp.error !== null && <Alert severity="error">{signUp.error.message}</Alert>}
          {FIELDS.map(({ name, label, type, autoComplete, hint }) => (
            <TextField
              key={name}
              {...register(name)}
              type={type}
              label={label}
              autoComplete={autoComplete}
              error={errors[name] !== undefined}
              helperText={errors[name]?.message ?? hint}
            />
          ))}
          <FormControl error={errors.acceptsDataPolicy !== undefined}>
            <FormControlLabel
              control={<Checkbox {...register('acceptsDataPolicy')} />}
              label={
                <>
                  Acepto la{' '}
                  <Link component={RouterLink} to="/privacidad" target="_blank">
                    política de tratamiento de datos
                  </Link>
                </>
              }
            />
            {errors.acceptsDataPolicy !== undefined && (
              <FormHelperText>{errors.acceptsDataPolicy.message}</FormHelperText>
            )}
          </FormControl>
          <Button type="submit" variant="contained" size="large" loading={signUp.isPending}>
            Crear cuenta
          </Button>
          <Typography>
            ¿Ya tienes cuenta?{' '}
            <Link component={RouterLink} to={{ pathname: '/ingresar', search }}>
              Ingresa
            </Link>
          </Typography>
        </Stack>
      </Paper>
    </Container>
  );
}
