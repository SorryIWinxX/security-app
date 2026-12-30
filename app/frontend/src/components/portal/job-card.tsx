import { Box, ButtonBase, Typography } from '@mui/material';
import { Link } from 'react-router';
import { toneOf } from '@/app/theme';
import { Tag } from '@/components/ui/tag';
import { type Job, publishedText, salaryText, WORK_MODE_LABELS } from '@/models/job';

interface Properties {
  readonly job: Job;
  readonly to: string;
  readonly selected?: boolean;
}

/** One job in a list, with the look of a candidate's card. The whole card is a link. */
export function JobCard({ job, to, selected = false }: Properties) {
  const tone = toneOf(job.id);
  return (
    <ButtonBase
      component={Link}
      to={to}
      aria-current={selected ? 'true' : undefined}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'stretch',
        justifyContent: 'flex-start',
        width: '100%',
        height: '100%',
        borderRadius: 1,
        overflow: 'hidden',
        textAlign: 'left',
        bgcolor: tone.background,
        color: tone.text,
        outline: selected ? '2px solid' : 'none',
        outlineColor: tone.text,
        '&:hover, &:focus-visible': { outline: '2px solid', outlineColor: tone.text },
      }}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, p: 2.5, borderRadius: 1, bgcolor: tone.accent }}>
        <Tag tone={tone} label={`${job.city} · ${WORK_MODE_LABELS[job.workMode]}`} />
        <Typography variant="h3">{job.title}</Typography>
      </Box>
      <Box sx={{ p: 2.5 }}>
        <Typography>{job.company}</Typography>
        <Typography sx={{ mt: 0.5, fontWeight: 600 }}>{salaryText(job)}</Typography>
        <Typography variant="body2" sx={{ mt: 1 }}>
          {publishedText(job.publishedAt)}
        </Typography>
      </Box>
    </ButtonBase>
  );
}
