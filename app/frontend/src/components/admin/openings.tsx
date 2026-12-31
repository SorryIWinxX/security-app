import { Button, Chip } from '@mui/material';
import { ListPage } from '@/components/admin/list-page';
import { Row } from '@/components/ui/row';
import { useToggleAnyOpening } from '@/hooks/use-admin';
import { publishedText } from '@/models/job';

export function AllOpenings() {
  const toggle = useToggleAnyOpening();
  return (
    <ListPage
      name="openings"
      title="Vacantes"
      searchLabel="Buscar por cargo, empresa o ciudad"
      row={(opening) => {
        const { id, title, company, city, publishedAt, status, companyActive } = opening;
        const open = status === 'open';
        return (
          <Row
            key={id}
            title={title}
            to={open && companyActive ? `/empleos/${id}` : undefined}
            details={`${company} · ${city} · ${publishedText(publishedAt)}`}
            status={
              <>
                {!companyActive && <Chip color="warning" label="Empresa suspendida" />}
                <Chip color={open ? 'success' : 'default'} label={open ? 'Abierta' : 'Cerrada'} />
              </>
            }
            actions={
              <Button
                size="small"
                variant="outlined"
                aria-label={`${open ? 'Cerrar' : 'Reabrir'} ${title}`}
                loading={toggle.isPending && toggle.variables.id === id}
                disabled={toggle.isPending}
                onClick={() => {
                  toggle.mutate(opening);
                }}
              >
                {open ? 'Cerrar' : 'Reabrir'}
              </Button>
            }
          />
        );
      }}
    />
  );
}
