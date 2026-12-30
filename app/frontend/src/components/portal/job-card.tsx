import { ButtonBase, Typography } from '@mui/material';
import { Link } from 'react-router';
import { type Job, publishedText, salaryText, WORK_MODE_LABELS } from '@/models/job';

interface Properties {
  readonly job: Job;
  readonly to: string;
  readonly selected?: boolean;
}

/** One job in a list. The whole card is a link. */
export function JobCard({ job, to, selected = false }: Properties) {
  return (
    <ButtonBase
      component={Link}
      to={to}
      aria-current={selected ? 'true' : undefined}
      sx={{
        display: 'block',
        width: '100%',
        height: '100%',
        p: 2.5,
        textAlign: 'left',
        borderRadius: 1,
        border: 1,
        borderColor: selected ? 'primary.main' : 'divider',
        bgcolor: 'background.paper',
        boxShadow: selected ? (theme) => `inset 0 0 0 1px ${theme.palette.primary.main}` : 'none',
        '&:hover, &:focus-visible': { borderColor: 'primary.main' },
      }}
    >
      <Typography variant="h3" color="primary">
        {job.title}
      </Typography>
      <Typography>{job.company}</Typography>
      <Typography color="textSecondary">
        {job.city} · {WORK_MODE_LABELS[job.workMode]}
      </Typography>
      <Typography sx={{ mt: 1.5, fontWeight: 600 }}>{salaryText(job)}</Typography>
      <Typography variant="body2" color="textSecondary">
        {publishedText(job.publishedAt)}
      </Typography>
    </ButtonBase>
  );
}
