import { Box, Button, Chip, type ChipProps, Stack, Typography } from '@mui/material';
import { applicationAnchor } from '@/components/candidates/application-anchor';
import { BlockNotice } from '@/components/ui/block-notice';
import { Section } from '@/components/ui/section';
import {
  useAcceptApplication,
  usePresentApplication,
  useRejectApplication,
  useWithdrawApplication,
} from '@/hooks/use-applications';
import type { Application, ApplicationStatus } from '@/models/candidate';

interface Properties {
  readonly applications: readonly Application[];
  readonly onEditSummary: () => void;
}

const STATUS: Readonly<Record<ApplicationStatus, { label: string; color: ChipProps['color'] }>> = {
  draft: { label: 'Borrador', color: 'warning' },
  presented: { label: 'Presentada', color: 'success' },
  withdrawn: { label: 'Retirada', color: 'default' },
  submitted: { label: 'Por aceptar', color: 'info' },
  rejected: { label: 'Rechazada', color: 'default' },
};

export function ApplicationsSection({ applications, onEditSummary }: Properties) {
  return (
    <Section title="Postulaciones">
      {applications.length === 0 ? (
        <Typography color="textSecondary">Aún no hay postulaciones.</Typography>
      ) : (
        <Stack component="ul" spacing={1.5} sx={{ m: 0, p: 0, listStyle: 'none' }}>
          {applications.map((application) => (
            <ApplicationCard
              key={application.id}
              application={application}
              onEditSummary={onEditSummary}
            />
          ))}
        </Stack>
      )}
    </Section>
  );
}

function ApplicationCard({
  application,
  onEditSummary,
}: {
  readonly application: Application;
  readonly onEditSummary: () => void;
}) {
  const present = usePresentApplication();
  const withdraw = useWithdrawApplication();
  const { id, opening, status, presentBlock, updatedAt, updatedBy } = application;
  const accept = useAcceptApplication();
  const reject = useRejectApplication();
  const busy = [present, withdraw, accept, reject].some(({ isPending }) => isPending);
  const when = new Date(updatedAt).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });

  return (
    <Box
      component="li"
      id={applicationAnchor(id)}
      tabIndex={-1}
      sx={{
        p: 2,
        bgcolor: 'background.default',
        borderRadius: 1,
        '&:focus': { outline: '2px solid', outlineColor: 'primary.main' },
      }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
        <Box>
          <Typography sx={{ fontWeight: 500, fontSize: '1.125rem' }}>{opening.title}</Typography>
          <Typography variant="body2" color="textSecondary">
            {opening.client.name} · {when}
            {updatedBy !== null && ` por ${updatedBy.name}`}
          </Typography>
        </Box>
        <Chip size="small" {...STATUS[status]} />
      </Box>
      {status === 'draft' && presentBlock !== null && <BlockNotice block={presentBlock} />}
      {status === 'submitted' && (
        <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
          <Button
            variant="contained"
            size="small"
            loading={accept.isPending}
            disabled={busy}
            onClick={() => {
              accept.mutate(application);
            }}
          >
            Aceptar
          </Button>
          <Button
            variant="outlined"
            size="small"
            loading={reject.isPending}
            disabled={busy}
            onClick={() => {
              reject.mutate(application);
            }}
          >
            Rechazar
          </Button>
        </Stack>
      )}
      {(status === 'draft' || status === 'presented') && (
        <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
          {status === 'draft' && presentBlock === null && (
            <Button
              variant="contained"
              size="small"
              loading={present.isPending}
              disabled={busy}
              onClick={() => {
                present.mutate(application);
              }}
            >
              Presentar al cliente
            </Button>
          )}
          {presentBlock?.code === 'SUMMARY_MISSING' && (
            <Button variant="contained" size="small" onClick={onEditSummary}>
              Añadir resumen
            </Button>
          )}
          <Button
            variant="outlined"
            size="small"
            loading={withdraw.isPending}
            disabled={busy}
            onClick={() => {
              withdraw.mutate(application);
            }}
          >
            Retirar
          </Button>
        </Stack>
      )}
    </Box>
  );
}
