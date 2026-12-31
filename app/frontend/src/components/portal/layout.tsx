import { Box, Button, Container, Link, Stack, Typography } from '@mui/material';
import React from 'react';
import { Outlet, Link as RouterLink, useLocation } from 'react-router';
import { BRAND } from '@/app/brand';
import logo from '@/assets/logo.svg';
import { useAccount, useSession } from '@/hooks/use-session';
import type { Role } from '@/models/account';
import { sessionStore } from '@/services/session';

/** The frame of every page: the menu depends on the account. */
export function PortalLayout() {
  const { pathname } = useLocation();
  // The router keeps the scroll of the page before. Choosing a job is not another page: it keeps
  // the place in the list.
  const page = pathname.startsWith('/empleos') ? '/empleos' : pathname;
  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);

  return (
    <Stack sx={{ minHeight: '100vh' }}>
      <Box component="header">
        <Container sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, py: 2.5 }}>
          <Link
            component={RouterLink}
            to="/"
            color="textPrimary"
            underline="hover"
            sx={{ display: 'flex', alignItems: 'center', gap: 1.5, fontWeight: 600, fontSize: '1.125rem', mr: 'auto' }}
          >
            {/* Decorative: the link already has the site's name. */}
            <img src={logo} alt="" width={27} height={44} />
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
  );
}

const JOBS = { to: '/empleos', label: 'Empleos' };

const LINKS: Readonly<Record<Role, readonly { to: string; label: string }[]>> = {
  candidate: [JOBS, { to: '/mis-postulaciones', label: 'Mis postulaciones' }, { to: '/mi-perfil', label: 'Mi perfil' }],
  company: [JOBS, { to: '/empresa', label: 'Mis vacantes' }, { to: '/empresa/perfil', label: 'Mi empresa' }],
  admin: [
    { to: '/admin/empresas', label: 'Empresas' },
    { to: '/admin/vacantes', label: 'Vacantes' },
    { to: '/admin/aspirantes', label: 'Aspirantes' },
    { to: '/clave', label: 'Contraseña' },
  ],
};

function Navigation() {
  const { token } = useSession();
  const { data: account } = useAccount();
  const own = account === undefined || account.mustChangePassword ? [JOBS] : LINKS[account.role];
  const links = token === null ? [JOBS, { to: '/ingresar', label: 'Ingresar' }] : own;

  return (
    <Box component="nav" aria-label="Principal" sx={{ display: 'flex', flexWrap: 'wrap', gap: { xs: 0, sm: 1 }, '& .MuiButton-text': { px: { xs: 1, sm: 2 } } }}>
      {links.map(({ to, label }) => (
        <Button key={to} component={RouterLink} to={to} color="inherit">
          {label}
        </Button>
      ))}
      {token === null ? (
        <Button component={RouterLink} to="/registro" variant="contained">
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
