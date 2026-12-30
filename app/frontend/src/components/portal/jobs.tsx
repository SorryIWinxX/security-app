import { Alert, Box, Button, Container, Pagination, Skeleton, Stack, TextField, Typography, useMediaQuery } from '@mui/material';
import type { Theme } from '@mui/material/styles';
import React from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router';
import { JobCard } from '@/components/portal/job-card';
import { JobDetail } from '@/components/portal/job-detail';
import { JobSearch } from '@/components/portal/job-search';
import { useJobs } from '@/hooks/use-portal';
import { CONTRACT_LABELS, WORK_MODE_LABELS } from '@/models/job';
import { validFilters } from '@/services/portal';

const FILTERS = [
  { name: 'workMode', label: 'Modalidad', options: WORK_MODE_LABELS },
  { name: 'contract', label: 'Tipo de contrato', options: CONTRACT_LABELS },
] as const;

/**
 * Results on the left and the chosen job on the right. On a phone they are two pages: the list,
 * and the job with a way back that keeps the search.
 */
export function Jobs() {
  const { id } = useParams();
  const [urlParams, setParams] = useSearchParams();
  const params = validFilters(urlParams);
  const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up('md'), { noSsr: true });
  const { data, error } = useJobs(params.toString());
  const query = params.toString();
  const linkTo = (jobId: string): string => `/empleos/${jobId}${query === '' ? '' : `?${query}`}`;
  const shown = id ?? (wide ? data?.items[0]?.id : undefined);

  const change = (name: string, value: string): void => {
    const next = new URLSearchParams(params);
    if (value === '') next.delete(name);
    else next.set(name, value);
    if (name !== 'page') next.delete('page');
    setParams(next);
  };

  // On a phone the job is another page, so it starts at the top. On a wide screen the list stays.
  React.useEffect(() => {
    if (id !== undefined && !wide) window.scrollTo(0, 0);
  }, [id, wide]);

  // A page past the end, from an old link: go to the last one.
  if (data !== undefined && data.total > 0 && data.items.length === 0) {
    const last = new URLSearchParams(params);
    last.set('page', String(Math.ceil(data.total / data.pageSize)));
    return <Navigate to={{ search: last.toString() }} replace />;
  }

  if (id !== undefined && !wide) {
    return (
      <Container sx={{ py: 2 }}>
        <Button component={Link} to={`/empleos?${query}`} color="inherit" sx={{ mb: 1 }}>
          ← Volver a los resultados
        </Button>
        <JobDetail id={id} />
      </Container>
    );
  }

  return (
    <>
      <Box sx={{ py: 1 }}>
        <Container>
          {/* The key fills the form again when the search changes from outside it. */}
          <JobSearch
            key={`${params.get('search') ?? ''}|${params.get('city') ?? ''}`}
            search={params.get('search') ?? ''}
            city={params.get('city') ?? ''}
          />
        </Container>
      </Box>
      <Container sx={{ pt: 3 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2, mb: 2.5 }}>
          <Typography variant="h2" component={id === undefined ? 'h1' : 'h2'} role="status" sx={{ mr: 'auto' }}>
            {data === undefined ? 'Empleos' : `${String(data.total)} ${data.total === 1 ? 'empleo' : 'empleos'}`}
          </Typography>
          {FILTERS.map(({ name, label, options }) => (
            <TextField
              key={name}
              select
              size="small"
              label={label}
              value={params.get(name) ?? ''}
              onChange={({ target }) => {
                change(name, target.value);
              }}
              slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
              sx={{ minWidth: 170 }}
            >
              <option value="">Todos</option>
              {Object.entries(options).map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </TextField>
          ))}
        </Box>
        {error !== null && <Alert severity="error">{error.message}</Alert>}
        {data === undefined && error === null && <Skeleton variant="rounded" height={420} />}
        {data?.total === 0 && (
          <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
            <Typography>No hay vacantes con esa búsqueda. Prueba con otro cargo o quita filtros.</Typography>
            <Button component={Link} to="/empleos" variant="outlined">
              Ver todas las vacantes
            </Button>
          </Stack>
        )}
        {data !== undefined && data.total > 0 && (
          <Box sx={{ display: 'grid', gap: 3, alignItems: 'start', gridTemplateColumns: { md: 'minmax(0, 2fr) minmax(0, 3fr)' } }}>
            <Stack spacing={2}>
              <Stack component="ul" spacing={1.5} sx={{ m: 0, p: 0, listStyle: 'none' }}>
                {data.items.map((job) => (
                  <li key={job.id}>
                    <JobCard job={job} to={linkTo(job.id)} selected={job.id === shown} />
                  </li>
                ))}
              </Stack>
              {data.total > data.pageSize && (
                <Pagination
                  count={Math.ceil(data.total / data.pageSize)}
                  page={Number(params.get('page') ?? 1)}
                  onChange={(_event, page) => {
                    change('page', String(page));
                  }}
                />
              )}
            </Stack>
            {wide && shown !== undefined && (
              <Box sx={{ position: 'sticky', top: 16, maxHeight: 'calc(100vh - 32px)', borderRadius: 1, overflowY: 'auto' }}>
                <JobDetail id={shown} />
              </Box>
            )}
          </Box>
        )}
      </Container>
    </>
  );
}
