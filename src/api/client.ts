// HTTP client for TournamentSystem-backend. In development Vite forwards /api to the backend
// (vite.config.ts); in production set VITE_API_URL to the backend's URL (…/api).

import { clearToken, getToken, SESSION_EXPIRED } from './sessionToken.ts';

const API_URL: string = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api';

/** Full address of an API path, for what doesn't go through request() (an EventSource). */
export const apiUrl = (path: string): string => `${API_URL}${path}`;

/** Error answered by the API (or a network failure), with a message ready to show. */
export class ApiError extends Error {
  readonly status: number;
  /** Extra detail, e.g. one message per invalid line of an imported list. */
  readonly details: string[];
  /** A fixed name to react to (e.g. "correo-sin-confirmar"), when the API gives one. */
  readonly code: string | undefined;

  constructor(status: number, message: string, details: string[] = [], code?: string) {
    super(message);
    this.status = status;
    this.details = details;
    this.code = code;
  }
}

const UNREACHABLE =
  'No se pudo conectar con el servidor. Revisa que el backend (TournamentSystem-backend) esté corriendo.';

const NO_API =
  'No se encontró el servidor de la app en esta dirección. Si está publicada, revisa que VITE_API_URL apunte al backend (…/api).';

export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  // The session's token goes with every request (the API says who may change what).
  const token = getToken();
  const headers: Record<string, string> = {
    ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, UNREACHABLE);
  }
  // A session the server no longer knows (expired, or the server restarted): forget it.
  if (response.status === 401 && token) {
    clearToken();
    window.dispatchEvent(new Event(SESSION_EXPIRED));
  }

  // 204 No Content (e.g. a delete) has no body.
  const data =
    response.status === 204 ? null : ((await response.json().catch(() => null)) as unknown);
  if (!response.ok) {
    const error =
      typeof data === 'object' && data !== null
        ? (data as { error?: unknown; details?: unknown; code?: unknown })
        : {};
    if (typeof error.error !== 'string' && [502, 503, 504].includes(response.status)) {
      // No answer from the API itself (e.g. Vite's dev proxy with the backend stopped).
      throw new ApiError(response.status, UNREACHABLE);
    }
    if (typeof error.error !== 'string' && [404, 405].includes(response.status)) {
      // Not the API answering (it always says why in JSON): the app's own host got the request,
      // e.g. a deploy without VITE_API_URL.
      throw new ApiError(response.status, NO_API);
    }
    throw new ApiError(
      response.status,
      typeof error.error === 'string'
        ? error.error
        : `Error del servidor (${String(response.status)}).`,
      Array.isArray(error.details) ? error.details.map(String) : [],
      typeof error.code === 'string' ? error.code : undefined,
    );
  }
  return data as T;
}
