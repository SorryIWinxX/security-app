import { sessionStore } from '@/services/session';

/** The server answered with an error, so asking again gives the same. */
export class ResponseError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

interface RequestOptions {
  readonly body?: unknown;
}

interface ErrorBody {
  readonly message?: string | readonly string[];
  readonly action?: string;
}

/**
 * Calls the API and returns its JSON. A failed response becomes an Error whose message joins
 * the server's reason and what to do about it, ready to show. A 401 also ends the session, which
 * brings back the login screen.
 *
 * @param method HTTP method.
 * @param path Path after `/api`.
 * @param options Body.
 * @returns Response body, or undefined when it is empty.
 *
 * @author Daniel Fernando La Rotta Peña
 * @version 2026-12-25
 * @since 1.0.0
 */
export async function request<T>(
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  path: string,
  { body }: RequestOptions = {},
): Promise<T> {
  const headers = new Headers();
  if (body !== undefined) headers.set('Content-Type', 'application/json');
  const { token } = sessionStore.get();
  if (token !== null) headers.set('Authorization', `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`/api${path}`, { method, headers, body: JSON.stringify(body) });
  } catch {
    throw new Error('No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.');
  }
  // A late answer to an old token must not close a newer session.
  if (response.status === 401 && token !== null && token === sessionStore.get().token) {
    sessionStore.close(true);
  }
  if (!response.ok) throw await errorFrom(response);
  const text = await response.text();
  return (text === '' ? undefined : JSON.parse(text)) as T;
}

async function errorFrom(response: Response): Promise<Error> {
  const body = (await response.json().catch(() => ({}))) as ErrorBody;
  const parts = [body.message, body.action].flat().filter((part) => part !== undefined);
  return new ResponseError(
    parts.join(' ') || 'Algo salió mal. Inténtalo de nuevo.',
    response.status,
  );
}
