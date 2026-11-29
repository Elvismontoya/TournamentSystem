// Session endpoints of the API (/api/sesion). There is no sign-up: the accounts are fixed.
import { request } from './client.ts';

export interface User {
  id: string;
  name: string;
  email: string;
}

export const authApi = {
  login: (email: string, password: string, remember: boolean) =>
    request<{ token: string; user: User }>('POST', '/sesion', { email, password, remember }),
  logout: () => request<null>('DELETE', '/sesion'),
  /** Who the saved token belongs to (401 if it is no longer valid). */
  me: () => request<User>('GET', '/sesion'),
};
