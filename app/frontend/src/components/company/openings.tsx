import { Button, Chip, Typography } from '@mui/material';
import { Link } from 'react-router';
import { Page, Pending } from '@/components/ui/page';
import { Row, Rows } from '@/components/ui/row';
import { useOwnOpenings } from '@/hooks/use-company';
import { publishedText, WORK_MODE_LABELS } from '@/models/job';

export function OwnOpenings() {
  const query = useOwnOpenings();
  const { data } = query;
  return (
    <Page
      title="Mis vacantes"
      action={
        <Button component={Link} to="/empresa/vacantes/nueva" variant="contained" size="large">
          Publicar vacante
        </Button>
      }
    >
      <Pending query={query} />
      {data?.length === 0 && <Typography>Aún no has publicado vacantes.</Typography>}
      <Rows label="Mis vacantes">
        {data?.map(({ id, title, city, workMode, publishedAt, status, submitted, applications }) => (
          <Row
            key={id}
            title={title}
            to={`/empresa/vacantes/${id}`}
            details={`${city} · ${WORK_MODE_LABELS[workMode]} · ${publishedText(publishedAt)}`}
            status={
              <>
                <Typography>{applications === 1 ? '1 postulación' : `${String(applications)} postulaciones`}</Typography>
                {submitted > 0 && <Chip color="info" label={`${String(submitted)} sin revisar`} />}
                <Chip
                  color={status === 'open' ? 'success' : 'default'}
                  label={status === 'open' ? 'Abierta' : 'Cerrada'}
                />
              </>
            }
          />
        ))}
      </Rows>
    </Page>
  );
}
