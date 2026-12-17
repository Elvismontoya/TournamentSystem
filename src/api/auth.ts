// Session (/api/sesion) and account (/api/cuenta) endpoints of the API: logging in, signing up,
// confirming the email and choosing a new password.
import { request } from './client.ts';

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface Session {
  token: string;
  user: User;
}

/** Error code of an account whose email isn't confirmed yet. */
export const UNCONFIRMED_EMAIL = 'correo-sin-confirmar';

export const authApi = {
  login: (email: string, password: string, remember: boolean) =>
    request<Session>('POST', '/sesion', { email, password, remember }),
  logout: () => request<null>('DELETE', '/sesion'),
  /** Who the saved token belongs to (401 if it is no longer valid). */
  me: () => request<User>('GET', '/sesion'),
};

/** Answers with a message to show ("Te enviamos un enlace…"). */
type Message = { message: string };

/** What the profile shows of the account's activity. */
export interface ProfileSummary {
  tournaments: number;
  /** Tournaments whose every competition has its champion. */
  finished: number;
  players: number;
  /** Matches already played (groups and knockout). */
  matches: number;
  /** Sessions open, this one included. */
  sessions: number;
}

export interface Profile {
  user: User;
  summary: ProfileSummary;
}

/** The logged-in organizer's own account (Mi perfil). Throws ApiError. */
export const profileApi = {
  get: () => request<Profile>('GET', '/cuenta'),
  rename: (name: string) => request<User>('PATCH', '/cuenta', { name }),
  /** Closes the session on every other device: how many were closed. */
  changePassword: (current: string, password: string) =>
    request<{ closed: number }>('PUT', '/cuenta/contrasena', { current, password }),
  logoutOthers: () => request<{ closed: number }>('DELETE', '/cuenta/sesiones'),
};

export const accountApi = {
  /** Only with the terms and the privacy policy accepted (the box ticked): the server keeps it. */
  register: (name: string, email: string, password: string, acceptTerms: boolean) =>
    request<Message>('POST', '/cuenta/registro', { name, email, password, acceptTerms }),
  /** Confirms the email of the link: the account is logged in. */
  verify: (token: string) => request<Session>('POST', '/cuenta/verificar', { token }),
  resendVerification: (email: string) =>
    request<Message>('POST', '/cuenta/reenviar-confirmacion', { email }),
  requestPasswordReset: (email: string) => request<Message>('POST', '/cuenta/recuperar', { email }),
  resetPassword: (token: string, password: string) =>
    request<Message>('POST', '/cuenta/restablecer', { token, password }),
};
