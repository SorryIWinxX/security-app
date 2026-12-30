import { Box, Button, Container, Link, Typography } from '@mui/material';
import { Outlet, Link as RouterLink } from 'react-router';
import { BRAND } from '@/app/brand';
import logo from '@/assets/logo.svg';
import { useResetSampleData } from '@/hooks/use-sample-data';
import { useAccount } from '@/hooks/use-session';
import { sessionStore } from '@/services/session';

export function Layout() {
  const { data: account } = useAccount();
  const reset = useResetSampleData();

  return (
    <>
      <Box component="header">
        <Container
          sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, py: 2.5 }}
        >
          <Link
            component={RouterLink}
            to="/panel"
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
            {/* Decorative: the link already has the site's name. */}
            <img src={logo} alt="" width={27} height={44} />
            {BRAND}
          </Link>
          <Button component={RouterLink} to="/empleos" color="inherit">
            Ver portal
          </Button>
          {account !== undefined && (
            <Typography color="textSecondary">
              {account.recruiter?.name}
              {account.role === 'admin' && ' (admin)'}
            </Typography>
          )}
          {account?.role === 'admin' && (
            <Button
              variant="outlined"
              loading={reset.isPending}
              onClick={() => {
                reset.mutate(undefined);
              }}
            >
              Restaurar datos de ejemplo
            </Button>
          )}
          <Button
            variant="outlined"
            onClick={() => {
              sessionStore.close();
            }}
          >
            Salir
          </Button>
        </Container>
      </Box>
      <Container component="main" sx={{ pt: { xs: 3, md: 5 }, pb: 8 }}>
        <Outlet />
      </Container>
    </>
  );
}
