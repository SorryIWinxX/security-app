import { Button, Chip, Link, Stack, Typography } from '@mui/material';
import { Link as RouterLink, useParams } from 'react-router';
import { Page, Pending } from '@/components/ui/page';
import { Row, Rows } from '@/components/ui/row';
import { useDecide, useOwnOpening, useToggleOpening } from '@/hooks/use-company';
import { type ApplicationStatus, CONTRACT_LABELS, RECEIVED_STATUS, salaryText, WORK_MODE_LABELS } from '@/models/job';
import type { ReceivedApplication } from '@/models/opening';

/** An opening of the company and the people who applied to it. */
export function OwnOpeningView() {
  const { id = '' } = useParams();
  const query = useOwnOpening(id);
  const toggle = useToggleOpening();
  const { data } = query;
  if (data === undefined) {
    return (
      <Page title="Vacante">
        <Pending query={query} />
      </Page>
    );
  }
  const { opening, applications } = data;
  const open = opening.status === 'open';

  return (
    <Page
      title={opening.title}
      action={
        <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
          <Button component={RouterLink} to={`/empresa/vacantes/${id}/editar`} variant="outlined">
            Editar
          </Button>
          <Button
            variant="outlined"
            loading={toggle.isPending}
            onClick={() => {
              toggle.mutate(opening);
            }}
          >
            {open ? 'Cerrar vacante' : 'Reabrir vacante'}
          </Button>
        </Stack>
      }
    >
      <Stack direction="row" sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1.5, mb: 4 }}>
        <Chip color={open ? 'success' : 'default'} label={open ? 'Abierta' : 'Cerrada'} />
        <Typography color="textSecondary">
          {[opening.city, WORK_MODE_LABELS[opening.workMode], CONTRACT_LABELS[opening.contract], salaryText(opening)].join(' · ')}
        </Typography>
        {open && (
          <Link component={RouterLink} to={`/empleos/${id}`}>
            Ver en el portal
          </Link>
        )}
      </Stack>
      <Typography variant="h2" sx={{ mb: 2 }}>
        Postulaciones
      </Typography>
      {applications.length === 0 && (
        <Typography color="textSecondary">Todavía no se ha postulado nadie.</Typography>
      )}
      <Rows label="Postulaciones">
        {applications.map((application) => (
          <ApplicantRow key={application.id} application={application} />
        ))}
      </Rows>
    </Page>
  );
}

/** What the company can do next. The server decides whether it is allowed. */
const STEPS: Readonly<Partial<Record<ApplicationStatus, readonly { status: ApplicationStatus; label: string }[]>>> = {
  submitted: [
    { status: 'in_process', label: 'Continuar proceso' },
    { status: 'rejected', label: 'Descartar' },
  ],
  in_process: [
    { status: 'hired', label: 'Contratar' },
    { status: 'rejected', label: 'Descartar' },
  ],
};

function ApplicantRow({ application }: { readonly application: ReceivedApplication }) {
  const decide = useDecide();
  const { applicant, status, createdAt } = application;
  const when = new Date(createdAt).toLocaleDateString('es-CO', { dateStyle: 'medium' });

  return (
    <Row
      title={applicant.name}
      details={`${applicant.role} · ${applicant.city} · ${when}`}
      status={<Chip {...RECEIVED_STATUS[status]} />}
      actions={STEPS[status]?.map((step, index) => (
        <Button
          key={step.status}
          size="small"
          variant={index === 0 ? 'contained' : 'outlined'}
          aria-label={`${step.label}: ${applicant.name}`}
          loading={decide.isPending && decide.variables.status === step.status}
          disabled={decide.isPending}
          onClick={() => {
            decide.mutate({ application, status: step.status });
          }}
        >
          {step.label}
        </Button>
      ))}
    >
      <Typography sx={{ mt: 1.5, maxWidth: '70ch', whiteSpace: 'pre-line' }}>
        {applicant.summary === '' ? 'No ha escrito un resumen.' : applicant.summary}
      </Typography>
      {applicant.email !== null && (
        <Link href={`mailto:${applicant.email}`} sx={{ display: 'inline-block', mt: 1 }}>
          {applicant.email}
        </Link>
      )}
    </Row>
  );
}
