import { Alert, Box, Button, Chip, Divider, Paper, Skeleton, Stack, Typography } from '@mui/material';
import { Link, useNavigate } from 'react-router';
import { useApply, useJob, useMyApplications } from '@/hooks/use-portal';
import { useAccount, useSession } from '@/hooks/use-session';
import { CONTRACT_LABELS, type Job, publishedText, salaryText, WORK_MODE_LABELS } from '@/models/job';

export function JobDetail({ id }: { readonly id: string }) {
  const { data: job, error } = useJob(id);
  if (error !== null) return <Alert severity="info">{error.message}</Alert>;
  if (job === undefined) return <Skeleton variant="rounded" height={420} />;

  return (
    <Paper component="article" variant="outlined" sx={{ p: { xs: 2.5, md: 4 } }}>
      <Typography variant="h2" component="h1">
        {job.title}
      </Typography>
      <Typography sx={{ mt: 0.5 }}>
        {job.company} · {job.city}
      </Typography>
      <Typography sx={{ mt: 2, fontWeight: 700, fontSize: '1.25rem' }}>{salaryText(job)}</Typography>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, mt: 1.5, mb: 3 }}>
        <Chip label={WORK_MODE_LABELS[job.workMode]} />
        <Chip label={CONTRACT_LABELS[job.contract]} />
      </Stack>
      <ApplyAction job={job} />
      <Divider sx={{ my: 3 }} />
      <Typography sx={{ whiteSpace: 'pre-line', maxWidth: '65ch' }}>{job.description}</Typography>
      <Typography variant="body2" color="textSecondary" sx={{ mt: 3 }}>
        {publishedText(job.publishedAt)}
      </Typography>
    </Paper>
  );
}

function ApplyAction({ job }: { readonly job: Job }) {
  const { token } = useSession();
  const navigate = useNavigate();
  const { data: account } = useAccount();
  const { data: applications } = useMyApplications();
  const apply = useApply();

  if (token === null) {
    return (
      <Button
        variant="contained"
        size="large"
        onClick={() => {
          void navigate(`/ingresar?${new URLSearchParams({ next: `/empleos/${job.id}` }).toString()}`);
        }}
      >
        Ingresa para postularte
      </Button>
    );
  }
  if (account !== undefined && account.role !== 'candidate') {
    return <Typography color="textSecondary">Solo las cuentas de aspirante pueden postularse.</Typography>;
  }
  const applied = applications?.some(
    (application) =>
      application.job.id === job.id &&
      application.status !== 'withdrawn' &&
      application.status !== 'rejected',
  );
  if (applied) {
    return (
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2 }}>
        <Chip color="success" label="Ya te postulaste" />
        <Button component={Link} to="/mis-postulaciones">
          Ver el estado
        </Button>
      </Box>
    );
  }
  return (
    <Button
      variant="contained"
      size="large"
      loading={apply.isPending || applications === undefined}
      onClick={() => {
        apply.mutate(job);
      }}
    >
      Postularme
    </Button>
  );
}
