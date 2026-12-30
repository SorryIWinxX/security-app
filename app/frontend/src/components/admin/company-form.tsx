import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Button, Chip, Paper, Stack, TextField, Typography } from '@mui/material';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router';
import { Page, Pending } from '@/components/ui/page';
import { useCompany, useCreateCompany, useGiveAccess, useToggleActive, useUpdateCompany } from '@/hooks/use-admin';
import type { AdminCompany, CompanyAccess } from '@/models/admin';
import {
  accessSchema,
  type AccessValues,
  companySchema,
  type CompanyValues,
  newCompanySchema,
  type NewCompanyValues,
} from '@/validations/company';

const PANEL = { p: { xs: 2.5, md: 4 } } as const;

const FIELDS = [
  { name: 'name', label: 'Nombre de la empresa', multiline: false, hint: undefined },
  { name: 'nit', label: 'NIT', multiline: false, hint: 'Con dígito de verificación: 900123456-7.' },
  { name: 'city', label: 'Ciudad', multiline: false, hint: undefined },
  { name: 'description', label: 'Descripción', multiline: true, hint: 'Opcional. La empresa puede cambiarla.' },
] as const;

export function NewCompany() {
  const create = useCreateCompany();
  const { register, handleSubmit, formState } = useForm<NewCompanyValues>({
    resolver: zodResolver(newCompanySchema),
    defaultValues: { name: '', nit: '', city: '', description: '', email: '' },
  });
  const { errors } = formState;
  const submit = handleSubmit((values) => {
    create.mutate(values);
  });

  return (
    <Page title="Crear empresa" maxWidth="sm">
      {create.data === undefined ? (
        <Paper elevation={0} sx={PANEL}>
          <Stack component="form" noValidate spacing={2.5} onSubmit={(event) => void submit(event)}>
            {FIELDS.map(({ name, label, multiline, hint }) => (
              <TextField
                key={name}
                {...register(name)}
                label={label}
                multiline={multiline}
                error={errors[name] !== undefined}
                helperText={errors[name]?.message ?? hint}
              />
            ))}
            <TextField
              {...register('email')}
              type="email"
              label="Correo de acceso"
              autoComplete="off"
              error={errors.email !== undefined}
              helperText={errors.email?.message ?? 'Con este correo ingresará la empresa.'}
            />
            <Stack direction="row" spacing={1}>
              <Button type="submit" variant="contained" size="large" loading={create.isPending}>
                Crear empresa
              </Button>
              <Button component={Link} to="/admin/empresas" variant="outlined" size="large">
                Cancelar
              </Button>
            </Stack>
          </Stack>
        </Paper>
      ) : (
        <Stack spacing={2.5} sx={{ alignItems: 'flex-start' }}>
          <Access access={create.data} />
          <Button component={Link} to="/admin/empresas" variant="contained">
            Ver empresas
          </Button>
        </Stack>
      )}
    </Page>
  );
}

/** The password is only here: it leaves the screen with the page and nobody can read it again. */
function Access({ access: { email, temporaryPassword } }: { readonly access: CompanyAccess }) {
  return (
    <Alert severity="success" sx={{ width: '100%', overflowWrap: 'anywhere' }}>
      <Typography>
        Entrega estos datos a la empresa por un medio seguro. La contraseña no se vuelve a mostrar, y tendrá que
        cambiarla al ingresar.
      </Typography>
      <Typography sx={{ mt: 1.5 }}>Correo: {email}</Typography>
      <Typography>
        Contraseña temporal:{' '}
        <Typography component="code" sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
          {temporaryPassword}
        </Typography>
      </Typography>
    </Alert>
  );
}

export function CompanyView() {
  const { id = '' } = useParams();
  const query = useCompany(id);
  const toggle = useToggleActive('companies');
  const { data: company } = query;
  if (company === undefined) {
    return (
      <Page title="Empresa" maxWidth="sm">
        <Pending query={query} />
      </Page>
    );
  }
  const { active } = company;

  return (
    <Page
      title={company.name}
      maxWidth="sm"
      action={<Chip color={active ? 'success' : 'default'} label={active ? 'Activa' : 'Suspendida'} />}
    >
      <Stack spacing={5}>
        <EditForm key={id} company={company} />
        <AccessForm key={`access-${id}`} company={company} />
        <Stack component="section" spacing={1.5} sx={{ alignItems: 'flex-start' }}>
          <Typography variant="h2">{active ? 'Suspender' : 'Activar'}</Typography>
          <Typography color="textSecondary">
            {active
              ? 'No podrá ingresar y sus vacantes dejarán de verse. No se borra nada.'
              : 'Podrá ingresar de nuevo y sus vacantes abiertas volverán al portal.'}
          </Typography>
          <Button
            variant="outlined"
            color={active ? 'error' : 'primary'}
            loading={toggle.isPending}
            onClick={() => {
              toggle.mutate(company);
            }}
          >
            {active ? 'Suspender empresa' : 'Activar empresa'}
          </Button>
        </Stack>
      </Stack>
    </Page>
  );
}

function EditForm({ company }: { readonly company: AdminCompany }) {
  const update = useUpdateCompany(company.id);
  const { name, nit, city, description } = company;
  const { register, handleSubmit, formState } = useForm<CompanyValues>({
    resolver: zodResolver(companySchema),
    defaultValues: { name, nit: nit ?? '', city, description },
  });
  const { errors } = formState;
  const save = handleSubmit((values) => {
    update.mutate(values);
  });

  return (
    <Paper elevation={0} sx={PANEL}>
      <Stack component="form" noValidate spacing={2.5} onSubmit={(event) => void save(event)}>
        {FIELDS.map((field) => (
          <TextField
            key={field.name}
            {...register(field.name)}
            label={field.label}
            multiline={field.multiline}
            error={errors[field.name] !== undefined}
            helperText={errors[field.name]?.message ?? field.hint}
          />
        ))}
        <Button type="submit" variant="contained" loading={update.isPending} sx={{ alignSelf: 'flex-start' }}>
          Guardar cambios
        </Button>
      </Stack>
    </Paper>
  );
}

function AccessForm({ company: { id, email } }: { readonly company: AdminCompany }) {
  const access = useGiveAccess(id);
  const { register, handleSubmit, formState } = useForm<AccessValues>({
    resolver: zodResolver(accessSchema),
    defaultValues: { email: email ?? '' },
  });
  const { errors } = formState;
  const submit = handleSubmit((values) => {
    access.mutate(values.email);
  });

  return (
    <Stack component="form" noValidate spacing={2} onSubmit={(event) => void submit(event)}>
      <Typography variant="h2">Acceso</Typography>
      <Typography color="textSecondary">
        {email === null
          ? 'Esta empresa todavía no puede ingresar.'
          : 'Genera otra contraseña si la olvidó o cambió de responsable. La anterior deja de servir y se cierran sus sesiones.'}
      </Typography>
      {access.data !== undefined && <Access access={access.data} />}
      <TextField
        {...register('email')}
        type="email"
        label="Correo de acceso"
        autoComplete="off"
        error={errors.email !== undefined}
        helperText={errors.email?.message}
      />
      <Button type="submit" variant="outlined" loading={access.isPending} sx={{ alignSelf: 'flex-start' }}>
        {email === null ? 'Dar acceso' : 'Generar contraseña temporal'}
      </Button>
    </Stack>
  );
}
