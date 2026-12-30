import { Button, Chip } from '@mui/material';
import { ListPage } from '@/components/admin/list-page';
import { Row } from '@/components/ui/row';
import { useToggleActive } from '@/hooks/use-admin';

export function Applicants() {
  const toggle = useToggleActive('applicants');
  return (
    <ListPage
      name="applicants"
      title="Aspirantes"
      searchLabel="Buscar por nombre o correo"
      row={(applicant) => {
        const { id, name, email, city, active } = applicant;
        return (
          <Row
            key={id}
            title={name}
            details={`${email} · ${city}`}
            status={<Chip color={active ? 'success' : 'default'} label={active ? 'Activa' : 'Suspendida'} />}
            actions={
              <Button
                size="small"
                variant="outlined"
                aria-label={`${active ? 'Suspender' : 'Activar'} a ${name}`}
                loading={toggle.isPending && toggle.variables.id === id}
                disabled={toggle.isPending}
                onClick={() => {
                  toggle.mutate(applicant);
                }}
              >
                {active ? 'Suspender' : 'Activar'}
              </Button>
            }
          />
        );
      }}
    />
  );
}
