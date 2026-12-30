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
  draft: { label: 'Draft', color: 'warning' },
  presented: { label: 'Presented', color: 'success' },
  withdrawn: { label: 'Withdrawn', color: 'default' },
  submitted: { label: 'Applied', color: 'info' },
  rejected: { label: 'Rejected', color: 'default' },
};

export function ApplicationsSection({ applications, onEditSummary }: Properties) {
  return (
    <Section title="Applications">
      {applications.length === 0 ? (
        <Typography color="textSecondary">No applications yet.</Typography>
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
  const when = new Date(updatedAt).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' });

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
            {updatedBy !== null && ` by ${updatedBy.name}`}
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
            Accept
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
            Reject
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
              Present to client
            </Button>
          )}
          {presentBlock?.code === 'SUMMARY_MISSING' && (
            <Button variant="contained" size="small" onClick={onEditSummary}>
              Add summary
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
            Withdraw
          </Button>
        </Stack>
      )}
    </Box>
  );
}
