import { Button, Chip, Stack } from '@mui/material';
import { Link } from 'react-router';
import { ListPage } from '@/components/admin/list-page';
import { Row } from '@/components/ui/row';
import { useResetSampleData } from '@/hooks/use-sample-data';

export function Companies() {
  const reset = useResetSampleData();
  return (
    <ListPage
      name="companies"
      title="Empresas"
      searchLabel="Buscar por nombre, NIT o ciudad"
      action={
        <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
          <Button
            variant="outlined"
            size="large"
            loading={reset.isPending}
            onClick={() => {
              reset.mutate(undefined);
            }}
          >
            Restaurar datos de ejemplo
          </Button>
          <Button component={Link} to="/admin/empresas/nueva" variant="contained" size="large">
            Crear empresa
          </Button>
        </Stack>
      }
      row={({ id, name, nit, city, email, openJobs, active }) => (
        <Row
          key={id}
          title={name}
          to={`/admin/empresas/${id}`}
          details={[`NIT ${nit ?? 'pendiente'}`, city, openJobs === 1 ? '1 vacante abierta' : `${String(openJobs)} vacantes abiertas`]
            .filter(Boolean)
            .join(' · ')}
          status={
            <>
              {email === null && <Chip color="warning" label="Sin acceso" />}
              <Chip color={active ? 'success' : 'default'} label={active ? 'Activa' : 'Suspendida'} />
            </>
          }
        />
      )}
    />
  );
}
