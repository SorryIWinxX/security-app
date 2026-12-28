const STORAGE_KEY = 'accessToken';

export interface Session {
  readonly token: string | null;
  /** The server stopped accepting the token, so the login screen says why it is there. */
  readonly expired: boolean;
}

let session: Session = { token: sessionStorage.getItem(STORAGE_KEY), expired: false };
const listeners = new Set<() => void>();

function change(next: Session): void {
  session = next;
  if (next.token === null) sessionStorage.removeItem(STORAGE_KEY);
  else sessionStorage.setItem(STORAGE_KEY, next.token);
  listeners.forEach((listener) => {
    listener();
  });
}

/**
 * The token of this tab. It is outside React because `http.ts` needs it too. sessionStorage
 * survives a reload, is not shared with other tabs and ends with the tab (ADR 0005).
 *
 * @author Daniel Fernando La Rotta Peña
 * @version 2026-12-28
 * @since 1.0.0
 */
export const sessionStore = {
  get: (): Session => session,
  open: (token: string): void => {
    change({ token, expired: false });
  },
  close: (expired = false): void => {
    change({ token: null, expired });
  },
  subscribe: (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
