import { useMutation, useQuery } from '@tanstack/react-query';
import React from 'react';
import { getAccount, logIn } from '@/services/auth';
import { type Session, sessionStore } from '@/services/session';
import type { LoginFormValues } from '@/validations/login';

export function useSession(): Session {
  return React.useSyncExternalStore(sessionStore.subscribe, sessionStore.get);
}

export function useLogIn() {
  return useMutation({
    mutationFn: ({ email, password }: LoginFormValues) => logIn(email, password),
    onSuccess: ({ accessToken }) => {
      sessionStore.open(accessToken);
    },
  });
}

/** The account that is logged in; without a session it does not ask. */
export function useAccount() {
  const { token } = useSession();
  return useQuery({ queryKey: ['account'], queryFn: getAccount, enabled: token !== null });
}
