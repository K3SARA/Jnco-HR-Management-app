import { AuthSession, LoginMode, ServerState } from './types';

const TOKEN_KEY = 'jnco_hr_token_v1';

// The sign-in lives only in this browser tab (sessionStorage): opening the link
// in a new tab or after closing the browser always starts at the login page.
// Older versions kept it in localStorage; drop any leftover token.
localStorage.removeItem(TOKEN_KEY);

export function getToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your internet connection.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, (data as { error?: string }).error || `Request failed (${res.status}).`);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T = { ok: true }>(path: string, body: unknown = {}) => request<T>('POST', path, body),
  put: <T = { ok: true }>(path: string, body: unknown) => request<T>('PUT', path, body),
  patch: <T = { ok: true }>(path: string, body: unknown) => request<T>('PATCH', path, body),
  del: <T = { ok: true }>(path: string) => request<T>('DELETE', path),

  login: (mode: LoginMode, username: string, password: string) =>
    request<{ token: string; session: AuthSession }>('POST', '/auth/login', { mode, username, password }),
  me: () => request<{ session: AuthSession }>('GET', '/auth/me'),
  state: () => request<ServerState>('GET', '/state'),
};

/**
 * Subscribe to live changes. Calls onChange whenever the server reports that
 * data relevant to this user changed. EventSource reconnects automatically.
 */
export function subscribeToChanges(onChange: () => void): () => void {
  const token = getToken();
  if (!token) return () => undefined;
  const source = new EventSource(`/api/events?token=${encodeURIComponent(token)}`);
  source.addEventListener('change', onChange);
  // After a reconnect we may have missed events, so refresh once.
  source.addEventListener('ready', onChange);
  return () => source.close();
}
