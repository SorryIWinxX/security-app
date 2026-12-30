import { Alert, Box, Button, Chip, type ChipProps, Container, Link, Paper, Skeleton, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router';
import { useMyApplications, useWithdrawMine } from '@/hooks/use-portal';
import type { ApplicationStatus } from '@/models/candidate';
import type { MyApplication } from '@/models/job';

/** The recruiter's statuses in the applicant's words. */
const STATUS: Readonly<Record<ApplicationStatus, { label: string; color: ChipProps['color']; text: string }>> = {
  submitted: { label: 'Enviada', color: 'info', text: 'Un reclutador la revisará.' },
  draft: { label: 'En revisión', color: 'warning', text: 'Un reclutador está preparando tu candidatura.' },
  presented: { label: 'Presentada', color: 'success', text: 'La empresa ya recibió tu perfil.' },
  rejected: { label: 'No seleccionada', color: 'default', text: 'Esta vez no continuaste en el proceso.' },
  withdrawn: { label: 'Retirada', color: 'default', text: 'Esta postulación se retiró.' },
};

export function MyApplications() {
  const { data, error } = useMyApplications();
  return (
    <Container maxWidth="md" sx={{ py: { xs: 3, md: 5 } }}>
      <Typography variant="h2" component="h1" sx={{ mb: 3 }}>
        Mis postulaciones
      </Typography>
      {error !== null && <Alert severity="error">{error.message}</Alert>}
      {data === undefined && error === null && <Skeleton variant="rounded" height={240} />}
      {data?.length === 0 && (
        <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
          <Typography>Todavía no te has postulado a ninguna vacante.</Typography>
          <Button component={RouterLink} to="/empleos" variant="contained">
            Buscar empleo
          </Button>
        </Stack>
      )}
      <Stack component="ul" spacing={1.5} sx={{ m: 0, p: 0, listStyle: 'none' }}>
        {data?.map((application) => (
          <ApplicationRow key={application.id} application={application} />
        ))}
      </Stack>
    </Container>
  );
}

function ApplicationRow({ application }: { readonly application: MyApplication }) {
  const withdraw = useWithdrawMine();
  const { job, status, createdAt } = application;
  const { label, color, text } = STATUS[status];
  const active = status !== 'withdrawn' && status !== 'rejected';

  return (
    <Paper component="li" variant="outlined" sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, p: 2.5 }}>
      <Box sx={{ flex: '1 1 260px' }}>
        <Typography variant="h3" component="h2">
          <Link component={RouterLink} to={`/empleos/${job.id}`} underline="hover">
            {job.title}
          </Link>
        </Typography>
        <Typography color="textSecondary">
          {job.company} · {job.city} · {new Date(createdAt).toLocaleDateString('es-CO', { dateStyle: 'medium' })}
        </Typography>
        <Typography sx={{ mt: 1 }}>{text}</Typography>
      </Box>
      <Stack sx={{ alignItems: 'flex-end', justifyContent: 'space-between', gap: 1, ml: 'auto' }}>
        <Chip label={label} color={color} />
        {active && (
          <Button
            size="small"
            loading={withdraw.isPending}
            aria-label={`Retirar mi postulación a ${job.title}`}
            onClick={() => {
              withdraw.mutate(application);
            }}
          >
            Retirar
          </Button>
        )}
      </Stack>
    </Paper>
  );
}
