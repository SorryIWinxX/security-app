import type React from 'react';
import { LoginView } from '@/components/auth/login';
import { useSession } from '@/hooks/use-session';

/** Shows the app to whoever is logged in, and the login screen to everyone else. */
export function SessionGate({ children }: { readonly children: React.ReactNode }) {
  const { token, expired } = useSession();
  return token === null ? <LoginView expired={expired} /> : children;
}
