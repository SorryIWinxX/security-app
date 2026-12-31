import { useMutation, useQuery } from '@tanstack/react-query';
import React from 'react';
import { useWrite } from '@/hooks/use-write';
import { changePassword, getAccount, logIn } from '@/services/auth';
import { type Session, sessionStore } from '@/services/session';
import type { LoginFormValues } from '@/validations/login';
import type { ChangePasswordValues } from '@/validations/password';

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

/** The server ends every session, so this one goes on with the token of the answer. */
export function useChangePassword() {
  return useWrite(
    async ({ currentPassword, password }: ChangePasswordValues) => {
      const { accessToken } = await changePassword(currentPassword, password);
      sessionStore.open(accessToken);
    },
    () => 'Contraseña guardada.',
  );
}

/** The account that is logged in; without a session it does not ask. */
export function useAccount() {
  const { token } = useSession();
  return useQuery({ queryKey: ['account'], queryFn: getAccount, enabled: token !== null });
}
