// The session's token, kept in the browser: in localStorage with "Recordarme" (survives closing
// the browser), in sessionStorage otherwise (only this tab). Storage can be blocked (private
// windows, settings): then the session simply lasts until the page is reloaded.

const KEY = 'torneos.sesion';

let memory: string | null = null;

function read(storage: () => Storage): string | null {
  try {
    return storage().getItem(KEY);
  } catch {
    return null;
  }
}

function remove(storage: () => Storage): void {
  try {
    storage().removeItem(KEY);
  } catch {
    // Blocked storage: nothing saved there.
  }
}

export function getToken(): string | null {
  return memory ?? read(() => localStorage) ?? read(() => sessionStorage);
}

export function saveToken(token: string, remember: boolean): void {
  memory = token;
  try {
    (remember ? localStorage : sessionStorage).setItem(KEY, token);
  } catch {
    // Blocked storage: the token stays in memory only.
  }
}

export function clearToken(): void {
  memory = null;
  remove(() => localStorage);
  remove(() => sessionStorage);
}

/** Fired when the server says the session is no longer valid (expired, logged out elsewhere). */
export const SESSION_EXPIRED = 'torneos:sesion-vencida';
