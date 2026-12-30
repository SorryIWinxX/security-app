import { Alert, Box, Button, Chip, Container, Skeleton, Stack, Typography } from '@mui/material';
import { Link } from 'react-router';
import { LIME, PINE } from '@/app/portal-theme';
import { JobCard } from '@/components/portal/job-card';
import { JobSearch } from '@/components/portal/job-search';
import { useCities, useJobs } from '@/hooks/use-portal';
import { useSession } from '@/hooks/use-session';

const STEPS = [
  { title: 'Crea tu perfil', text: 'Cuenta qué cargo buscas, dónde vives y qué sabes hacer.' },
  { title: 'Postúlate', text: 'Un clic por vacante. Tu perfil viaja con la postulación.' },
  { title: 'Sigue el proceso', text: 'Mira si la recibieron, si la aceptaron y si ya llegó a la empresa.' },
] as const;

export function Landing() {
  const { token } = useSession();
  const { data: jobs, error } = useJobs('');
  const { data: cities } = useCities();

  return (
    <>
      <Box sx={{ bgcolor: PINE, color: '#FFFFFF', pt: { xs: 5, md: 10 }, pb: { xs: 5, md: 9 } }}>
        <Container>
          <Typography variant="h1" sx={{ maxWidth: '22ch' }}>
            El trabajo que buscas, sin perderle el rastro
          </Typography>
          <Typography sx={{ mt: 2, mb: 4, maxWidth: '52ch', fontSize: '1.125rem' }}>
            Busca vacantes en Colombia, postúlate gratis y mira en qué va cada proceso.
          </Typography>
          <JobSearch />
          {cities !== undefined && cities.length > 0 && (
            <Stack direction="row" component="ul" aria-label="Buscar por ciudad" sx={{ flexWrap: 'wrap', gap: 1, m: 0, mt: 2.5, p: 0, listStyle: 'none' }}>
              {cities.map(({ city, jobs: count }) => (
                <li key={city}>
                  <Chip
                    clickable
                    component={Link}
                    to={`/empleos?${new URLSearchParams({ city }).toString()}`}
                    label={`${city} (${String(count)})`}
                    variant="outlined"
                    sx={{ color: LIME, borderColor: LIME }}
                  />
                </li>
              ))}
            </Stack>
          )}
        </Container>
      </Box>

      <Container component="section" aria-labelledby="recent" sx={{ mt: { xs: 5, md: 8 } }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2, mb: 2.5 }}>
          <Typography id="recent" variant="h2" sx={{ mr: 'auto' }}>
            Vacantes recientes
          </Typography>
          <Button component={Link} to="/empleos">
            {jobs === undefined ? 'Ver todas' : `Ver las ${String(jobs.total)} vacantes`}
          </Button>
        </Box>
        {error !== null && <Alert severity="error">{error.message}</Alert>}
        {jobs === undefined && error === null && <Skeleton variant="rounded" height={340} />}
        {jobs?.total === 0 && (
          <Typography color="textSecondary">Aún no hay vacantes abiertas. Vuelve pronto.</Typography>
        )}
        <Box
          component="ul"
          sx={{ display: 'grid', gap: 2, gridTemplateColumns: { sm: '1fr 1fr', md: 'repeat(3, 1fr)' }, m: 0, p: 0, listStyle: 'none' }}
        >
          {jobs?.items.slice(0, 6).map((job) => (
            <li key={job.id}>
              <JobCard job={job} to={`/empleos/${job.id}`} />
            </li>
          ))}
        </Box>
      </Container>

      <Container component="section" aria-labelledby="how" sx={{ mt: { xs: 6, md: 10 } }}>
        <Typography id="how" variant="h2">
          Cómo funciona
        </Typography>
        <Box
          component="ol"
          sx={{ display: 'grid', gap: { xs: 3, md: 5 }, gridTemplateColumns: { md: 'repeat(3, 1fr)' }, mt: 3, mb: 4, pl: 2.5, '& li::marker': { fontWeight: 700, color: 'primary.main' } }}
        >
          {STEPS.map(({ title, text }) => (
            <li key={title}>
              <Typography variant="h3">{title}</Typography>
              <Typography color="textSecondary">{text}</Typography>
            </li>
          ))}
        </Box>
        {token === null && (
          <Button component={Link} to="/registro" variant="contained" size="large">
            Crear mi cuenta
          </Button>
        )}
      </Container>
    </>
  );
}
