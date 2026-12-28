interface RequestOptions {
  readonly body?: unknown;
  readonly recruiterId?: string;
}

interface ErrorBody {
  readonly message?: string | readonly string[];
  readonly action?: string;
}

/**
 * Calls the API and returns its JSON. A failed response becomes an Error whose message joins
 * the server's reason and what to do about it, ready to show.
 *
 * @param method HTTP method.
 * @param path Path after `/api`.
 * @param options Body, and the recruiter who acts.
 * @returns Response body, or undefined when it is empty.
 *
 * @author Daniel Fernando La Rotta Peña
 * @version 2026-12-25
 * @since 1.0.0
 */
export async function request<T>(
  method: 'GET' | 'POST' | 'PATCH',
  path: string,
  { body, recruiterId }: RequestOptions = {},
): Promise<T> {
  const headers = new Headers();
  if (body !== undefined) headers.set('Content-Type', 'application/json');
  if (recruiterId !== undefined) headers.set('X-Recruiter-Id', recruiterId);

  let response: Response;
  try {
    response = await fetch(`/api${path}`, { method, headers, body: JSON.stringify(body) });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }
  if (!response.ok) throw await errorFrom(response);
  const text = await response.text();
  return (text === '' ? undefined : JSON.parse(text)) as T;
}

async function errorFrom(response: Response): Promise<Error> {
  const body = (await response.json().catch(() => ({}))) as ErrorBody;
  const parts = [body.message, body.action].flat().filter((part) => part !== undefined);
  return new Error(parts.join(' ') || 'Something went wrong. Try again.');
}
