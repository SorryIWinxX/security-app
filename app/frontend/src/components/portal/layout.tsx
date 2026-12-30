import { Box, Button, Container, CssBaseline, Link, Stack, ThemeProvider, Typography } from '@mui/material';
import React from 'react';
import { Outlet, Link as RouterLink, useLocation } from 'react-router';
import { BRAND, PINE, portalTheme } from '@/app/portal-theme';
import { useAccount, useSession } from '@/hooks/use-session';
import { sessionStore } from '@/services/session';

export function PortalLayout() {
  const { pathname } = useLocation();
  // The router keeps the scroll of the page before.
  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <ThemeProvider theme={portalTheme}>
      <CssBaseline />
      <Stack sx={{ minHeight: '100vh' }}>
        <Box component="header" sx={{ bgcolor: PINE, color: '#FFFFFF' }}>
          <Container sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: { xs: 0.5, sm: 1.5 }, py: 1.5 }}>
            <Link
              component={RouterLink}
              to="/"
              color="inherit"
              underline="none"
              sx={{ fontWeight: 800, fontSize: '1.5rem', letterSpacing: '-0.04em', mr: 'auto' }}
            >
              {BRAND}
            </Link>
            <Navigation />
          </Container>
        </Box>
        <Box component="main" sx={{ flex: 1 }}>
          <Outlet />
        </Box>
        <Box component="footer" sx={{ borderTop: 1, borderColor: 'divider', mt: 8 }}>
          <Container sx={{ display: 'flex', flexWrap: 'wrap', gap: 3, py: 3 }}>
            <Typography variant="body2" color="textSecondary" sx={{ mr: 'auto' }}>
              {BRAND} es una demostración: las empresas y vacantes son inventadas.
            </Typography>
            <Link component={RouterLink} to="/privacidad" variant="body2">
              Tratamiento de datos
            </Link>
          </Container>
        </Box>
      </Stack>
    </ThemeProvider>
  );
}

function Navigation() {
  const { token } = useSession();
  const { data: account } = useAccount();
  const links =
    token === null
      ? [{ to: '/empleos', label: 'Empleos' }, { to: '/ingresar', label: 'Ingresar' }]
      : account === undefined
        ? [{ to: '/empleos', label: 'Empleos' }]
        : account.role === 'candidate'
          ? [
              { to: '/empleos', label: 'Empleos' },
              { to: '/mis-postulaciones', label: 'Mis postulaciones' },
              { to: '/mi-perfil', label: 'Mi perfil' },
            ]
          : [{ to: '/empleos', label: 'Empleos' }, { to: '/panel', label: 'Panel' }];

  return (
    <Box component="nav" aria-label="Principal" sx={{ display: 'flex', flexWrap: 'wrap', gap: { xs: 0, sm: 1 } }}>
      {links.map(({ to, label }) => (
        <Button key={to} component={RouterLink} to={to} color="inherit">
          {label}
        </Button>
      ))}
      {token === null ? (
        <Button component={RouterLink} to="/registro" variant="contained" color="secondary">
          Crear cuenta
        </Button>
      ) : (
        <Button
          color="inherit"
          onClick={() => {
            sessionStore.close();
          }}
        >
          Salir
        </Button>
      )}
    </Box>
  );
}
