import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Button, Container, Dialog, DialogActions, DialogContent, DialogTitle, Link, Paper, Stack, TextField, Typography } from '@mui/material';
import React from 'react';
import { useForm } from 'react-hook-form';
import { Link as RouterLink } from 'react-router';
import { useFeedback } from '@/hooks/use-feedback';
import { useDeleteAccount, useUpdateProfile } from '@/hooks/use-portal';
import { useAccount } from '@/hooks/use-session';
import type { Candidate } from '@/models/account';
import { getMyData } from '@/services/portal';
import { type ProfileFormValues, profileSchema } from '@/validations/portal';

export function MyProfile() {
  const { data: account } = useAccount();
  const candidate = account?.candidate;
  if (!candidate) return null;
  return (
    <Container maxWidth="sm" sx={{ py: { xs: 3, md: 5 } }}>
      <Typography variant="h1" sx={{ mb: 3 }}>
        Mi perfil
      </Typography>
      <ProfileForm candidate={candidate} />
      <Typography sx={{ mt: 3 }}>
        <Link component={RouterLink} to="/clave">
          Cambiar contraseña
        </Link>
      </Typography>
      <OwnData />
    </Container>
  );
}

function ProfileForm({ candidate: { name, role, city, summary } }: { readonly candidate: Candidate }) {
  const update = useUpdateProfile();
  const { register, handleSubmit, formState } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name, role, city, summary },
  });
  const { errors } = formState;
  const save = handleSubmit((values) => {
    update.mutate(values);
  });

  return (
    <Paper elevation={0} sx={{ p: { xs: 2.5, md: 4 } }}>
      <Stack component="form" noValidate spacing={2.5} onSubmit={(event) => void save(event)}>
        <TextField {...register('name')} label="Nombre completo" autoComplete="name" error={errors.name !== undefined} helperText={errors.name?.message} />
        <TextField {...register('role')} label="Cargo que buscas" error={errors.role !== undefined} helperText={errors.role?.message} />
        <TextField {...register('city')} label="Ciudad" autoComplete="address-level2" error={errors.city !== undefined} helperText={errors.city?.message} />
        <TextField
          {...register('summary')}
          label="Resumen"
          multiline
          minRows={4}
          error={errors.summary !== undefined}
          helperText={errors.summary?.message ?? 'Tu experiencia en pocas frases. Las empresas lo leen con cada postulación.'}
        />
        <Button type="submit" variant="contained" loading={update.isPending} sx={{ alignSelf: 'flex-start' }}>
          Guardar perfil
        </Button>
      </Stack>
    </Paper>
  );
}

/** Access and deletion of personal data, as Ley 1581 asks. */
function OwnData() {
  const notify = useFeedback();
  const [deleting, setDeleting] = React.useState(false);

  const download = async (): Promise<void> => {
    try {
      const file = new Blob([JSON.stringify(await getMyData(), null, 2)], { type: 'application/json' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = 'mis-datos.json';
      link.click();
      URL.revokeObjectURL(link.href);
    } catch (error) {
      notify({ severity: 'error', message: error instanceof Error ? error.message : String(error) });
    }
  };

  return (
    <Stack component="section" aria-labelledby="own-data" spacing={1.5} sx={{ mt: 5, alignItems: 'flex-start' }}>
      <Typography id="own-data" variant="h2">
        Mis datos
      </Typography>
      <Typography color="textSecondary">
        Descarga una copia de todo lo que guardamos sobre ti, o elimina tu cuenta.
      </Typography>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
        <Button variant="outlined" onClick={() => void download()}>
          Descargar mis datos
        </Button>
        <Button
          color="error"
          onClick={() => {
            setDeleting(true);
          }}
        >
          Eliminar mi cuenta
        </Button>
      </Stack>
      {deleting && (
        <DeleteAccount
          onClose={() => {
            setDeleting(false);
          }}
        />
      )}
    </Stack>
  );
}

function DeleteAccount({ onClose }: { readonly onClose: () => void }) {
  const remove = useDeleteAccount();
  const [password, setPassword] = React.useState('');

  const submit = (event: React.SyntheticEvent): void => {
    event.preventDefault();
    remove.mutate(password);
  };

  return (
    <Dialog open onClose={onClose} aria-labelledby="delete-title">
      <form onSubmit={submit}>
        <DialogTitle id="delete-title">¿Eliminar tu cuenta?</DialogTitle>
        <DialogContent>
          <Typography sx={{ mb: 2 }}>
            Borraremos tu perfil y todas tus postulaciones. No se puede deshacer.
          </Typography>
          {remove.error !== null && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {remove.error.message}
            </Alert>
          )}
          <TextField
            type="password"
            label="Tu contraseña"
            autoComplete="current-password"
            autoFocus
            fullWidth
            required
            margin="dense"
            value={password}
            onChange={({ target }) => {
              setPassword(target.value);
            }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Conservar mi cuenta</Button>
          <Button type="submit" color="error" variant="contained" loading={remove.isPending}>
            Eliminar cuenta
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
