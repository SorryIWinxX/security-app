import { Box, Button, Container, Link, MenuItem, TextField } from '@mui/material';
import { Outlet, Link as RouterLink } from 'react-router';
import logo from '@/assets/logo.svg';
import { useRecruiter, useRecruiters } from '@/hooks/use-recruiter';
import { useResetSampleData } from '@/hooks/use-sample-data';

export function Layout() {
  const { recruiterId, select } = useRecruiter();
  const { data: recruiters = [] } = useRecruiters();
  const reset = useResetSampleData();

  return (
    <>
      <Box component="header">
        <Container
          sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, py: 2.5 }}
        >
          <Link
            component={RouterLink}
            to="/"
            color="textPrimary"
            underline="hover"
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              fontWeight: 600,
              fontSize: '1.125rem',
              mr: 'auto',
            }}
          >
            {/* Decorative: the link already has the app's name. */}
            <img src={logo} alt="" width={27} height={44} />
            Candidate openings
          </Link>
          <Button
            variant="outlined"
            loading={reset.isPending}
            onClick={() => {
              reset.mutate(undefined);
            }}
          >
            Reset sample data
          </Button>
          <TextField
            select
            size="small"
            label="Recruiter"
            value={recruiterId}
            onChange={(event) => {
              select(event.target.value);
            }}
            sx={{ minWidth: 130, '& .MuiOutlinedInput-root': { borderRadius: 999 } }}
          >
            {recruiters.map(({ id, name }) => (
              <MenuItem key={id} value={id}>
                {name}
              </MenuItem>
            ))}
          </TextField>
        </Container>
      </Box>
      <Container component="main" sx={{ pt: { xs: 3, md: 5 }, pb: 8 }}>
        <Outlet />
      </Container>
    </>
  );
}
