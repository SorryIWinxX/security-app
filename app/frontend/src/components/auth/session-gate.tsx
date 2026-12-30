import { Alert, Button, Container, Skeleton } from '@mui/material';
import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router';
import { useAccount, useSession } from '@/hooks/use-session';
import type { Account, Role } from '@/models/account';

const HOMES: Readonly<Record<Role, string>> = {
  admin: '/admin/empresas',
  company: '/empresa',
  candidate: '/mis-postulaciones',
};

export const homeOf = ({ role }: Account): string => HOMES[role];

/** Where to go after the login. Only a path of this site: a link cannot send people elsewhere. */
export function safeNext(next: string | null): string | null {
  if (next === null) return null;
  const url = URL.canParse(next, window.location.origin) ? new URL(next, window.location.origin) : null;
  if (url?.origin !== window.location.origin) return null;
  return url.pathname + url.search;
}

/**
 * Shows its routes to one role, or to any without `role`, and sends everyone else where they
 * belong. An account with a temporary password can only change it. It only
 * decides what to show: the server checks every request by itself.
 */
export function RequireAccount({ role }: { readonly role?: Role }) {
  const { token } = useSession();
  const { pathname, search } = useLocation();
  const { data: account, error, refetch } = useAccount();

  if (token === null) {
    return <Navigate to={`/ingresar?${new URLSearchParams({ next: pathname + search }).toString()}`} replace />;
  }
  if (error !== null) {
    return (
      <Container sx={{ py: 6 }}>
        <Alert severity="error" action={<Button color="inherit" onClick={() => void refetch()}>Reintentar</Button>}>
          {error.message}
        </Alert>
      </Container>
    );
  }
  if (account === undefined) {
    return (
      <Container sx={{ py: 6 }}>
        <Skeleton variant="rounded" height={320} />
      </Container>
    );
  }
  if (account.mustChangePassword && pathname !== '/clave') return <Navigate to="/clave" replace />;
  if (role !== undefined && account.role !== role) {
    return <Navigate to={homeOf(account)} replace />;
  }
  return <Outlet />;
}

/** Login and sign up: someone with a session goes on to what they wanted. */
export function OnlyAnonymous() {
  const { token } = useSession();
  const [params] = useSearchParams();
  const { data: account } = useAccount();
  if (token === null || account === undefined) return <Outlet />;
  return <Navigate to={safeNext(params.get('next')) ?? homeOf(account)} replace />;
}
