import { Box, ButtonBase, Skeleton, Stack, TextField, Typography } from '@mui/material';
import React from 'react';
import { Link, useSearchParams } from 'react-router';
import { toneOf } from '@/app/theme';
import { FadeIn } from '@/components/ui/fade-in';
import { LoadError } from '@/components/ui/load-error';
import { Tag } from '@/components/ui/tag';
import { useCandidates } from '@/hooks/use-candidates';
import type { Candidate } from '@/models/candidate';

export function CandidateList() {
  const [params, setParams] = useSearchParams();
  const search = params.get('search') ?? '';
  const { data, error, refetch } = useCandidates(React.useDeferredValue(search.trim()));

  return (
    <FadeIn>
      <Stack spacing={4}>
        <Typography variant="h1">Busca candidatos</Typography>
        <TextField
          type="search"
          label="Buscar por nombre, cargo o resumen"
          value={search}
          onChange={({ target }) => {
            setParams(target.value === '' ? {} : { search: target.value }, { replace: true });
          }}
          fullWidth
        />
        {error !== null && <LoadError message={error.message} onRetry={() => void refetch()} />}
        {data === undefined && error === null && <Skeleton variant="rounded" height={320} />}
        {data?.length === 0 && (
          <Typography color="textSecondary">Nadie coincide con “{search}”.</Typography>
        )}
        {data !== undefined && data.length > 0 && (
          <Box
            component="ul"
            sx={{
              display: 'grid',
              gap: 2,
              gridTemplateColumns: { sm: '1fr 1fr', md: 'repeat(3, 1fr)' },
              m: 0,
              p: 0,
              listStyle: 'none',
            }}
          >
            {data.map((candidate) => (
              <CandidateCard key={candidate.id} candidate={candidate} />
            ))}
          </Box>
        )}
      </Stack>
    </FadeIn>
  );
}

/** The whole card is one link. Initials stand in for a photo, because the data has none. */
function CandidateCard({ candidate: { id, name, role, summary } }: { readonly candidate: Candidate }) {
  const tone = toneOf(id);
  const initials = name
    .split(' ')
    .map((word) => word.charAt(0))
    .join('');

  return (
    <Box component="li" sx={{ display: 'flex' }}>
      <ButtonBase
        component={Link}
        to={`/panel/candidates/${id}`}
        aria-label={name}
        aria-describedby={`about-${id}`}
        sx={{
          flex: 1,
          flexDirection: 'column',
          alignItems: 'stretch',
          justifyContent: 'flex-start',
          borderRadius: 1,
          overflow: 'hidden',
          textAlign: 'left',
          bgcolor: tone.background,
          color: tone.text,
          '&:hover, &:focus-visible': { outline: '2px solid', outlineColor: tone.text },
        }}
      >
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            p: 2.5,
            borderRadius: 1,
            bgcolor: tone.accent,
          }}
        >
          <Tag tone={tone} label={role} />
          <Typography aria-hidden sx={{ fontSize: '4.5rem', lineHeight: 1, letterSpacing: '-0.04em' }}>
            {initials}
          </Typography>
        </Box>
        <Box id={`about-${id}`} sx={{ p: 2.5 }}>
          <Typography variant="h3" component="h2">
            {name}
          </Typography>
          <Typography sx={{ mt: 1 }}>{summary === '' ? 'Aún sin resumen' : summary}</Typography>
        </Box>
      </ButtonBase>
    </Box>
  );
}
