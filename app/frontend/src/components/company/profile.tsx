import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Link, Paper, Stack, TextField, Typography } from '@mui/material';
import { useForm } from 'react-hook-form';
import { Link as RouterLink } from 'react-router';
import { Page } from '@/components/ui/page';
import { useUpdateCompanyProfile } from '@/hooks/use-company';
import { useAccount } from '@/hooks/use-session';
import type { Account } from '@/models/account';
import { companyProfileSchema, type CompanyProfileValues } from '@/validations/company';

export function CompanyProfile() {
  const { data: account } = useAccount();
  if (!account?.company) return null;
  return (
    <Page title={account.company.name} maxWidth="sm">
      <ProfileForm company={account.company} />
      <Typography sx={{ mt: 3 }}>
        <Link component={RouterLink} to="/clave">
          Cambiar contraseña
        </Link>
      </Typography>
    </Page>
  );
}

function ProfileForm({ company: { city, description } }: { readonly company: NonNullable<Account['company']> }) {
  const update = useUpdateCompanyProfile();
  const { register, handleSubmit, formState } = useForm<CompanyProfileValues>({
    resolver: zodResolver(companyProfileSchema),
    defaultValues: { city, description },
  });
  const { errors } = formState;
  const save = handleSubmit((values) => {
    update.mutate(values);
  });

  return (
    <Paper elevation={0} sx={{ p: { xs: 2.5, md: 4 } }}>
      <Stack component="form" noValidate spacing={2.5} onSubmit={(event) => void save(event)}>
        <Typography color="textSecondary">
          Los aspirantes ven estos datos en cada vacante. Para cambiar el nombre o el NIT, escribe al administrador.
        </Typography>
        <TextField {...register('city')} label="Ciudad" error={errors.city !== undefined} helperText={errors.city?.message} />
        <TextField
          {...register('description')}
          label="Sobre la empresa"
          multiline
          minRows={4}
          error={errors.description !== undefined}
          helperText={errors.description?.message}
        />
        <Button type="submit" variant="contained" loading={update.isPending} sx={{ alignSelf: 'flex-start' }}>
          Guardar
        </Button>
      </Stack>
    </Paper>
  );
}
