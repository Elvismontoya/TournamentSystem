// Session (/api/sesion) and account (/api/cuenta) endpoints of the API: logging in, signing up,
// confirming the email and choosing a new password.
import { request } from './client.ts';

/**
 * What an account can do: every new one is a «visor» (it sees, and runs the broadcasts shared
 * with it); with an active subscription, an «organizador» (it creates and changes its
 * tournaments); the «superusuario» runs the platform.
 */
export type Role = 'visor' | 'organizador' | 'superusuario';

/** A subscription's plan («sin_vencimiento»: never ends). */
export type SubscriptionPlan = 'mensual' | 'anual' | 'sin_vencimiento';

export interface Subscription {
  plan: SubscriptionPlan;
  /** ISO dates; `until` is null for one that never ends. */
  since: string;
  until: string | null;
  /** Given at the start, activated by hand, or paid. */
  origin: 'inicial' | 'manual' | 'pasarela';
}

export interface User {
  id: string;
  name: string;
  email: string;
  /** The email was confirmed: not needed to log in, but to create tournaments. */
  verified: boolean;
  role: Role;
  /** The active subscription (null: none, or it ended). */
  subscription: Subscription | null;
}

/** Whether the account's role lets it create tournaments (and change its own). */
export const canOrganize = (user: Pick<User, 'role'>): boolean => user.role !== 'visor';

/**
 * What «Crear torneo» leads to: the plans without a subscription, confirming the email if it
 * isn't yet, else the wizard.
 */
export const createStep = (
  user: Pick<User, 'role' | 'verified'>,
): 'plans' | 'confirm' | 'create' =>
  !canOrganize(user) ? 'plans' : user.verified ? 'create' : 'confirm';

/** Error code of an account that needs a subscription to create tournaments. */
export const NO_SUBSCRIPTION = 'sin-suscripcion';
/** Error code of a change to a tournament whose owner's subscription ended. */
export const READ_ONLY = 'solo-lectura';

export interface Session {
  token: string;
  user: User;
}

/** Error code of logging in with a suspended account (the message says until when and why). */
export const SUSPENDED = 'cuenta-suspendida';

/** Error code of creating a tournament with the email not confirmed yet. */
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

/** The account's own statistics (Mi perfil). */
export interface AccountStats {
  /** When it signed up (ISO). */
  since: string;
  /** The tournaments it created. */
  organized: {
    total: number;
    /** Not finished, with some match played. */
    inProgress: number;
    finished: number;
    /** With a public link. */
    published: number;
    /** Created per month, the last six (the current one last). */
    created: { month: string; count: number }[];
    bySport: { sport: string; count: number }[];
    byFormat: { format: string; count: number }[];
    players: number;
    delegations: number;
    teams: number;
    matches: number;
  };
  /** Live scoreboards, in its tournaments and the ones shared with it. */
  live: {
    /** Tournaments of others whose broadcast it runs. */
    broadcasts: number;
    tables: number;
    /** Matches with some point scored live. */
    matches: number;
    points: number;
  };
}

/** The logged-in organizer's own account (Mi perfil). Throws ApiError. */
export const profileApi = {
  get: () => request<Profile>('GET', '/cuenta'),
  stats: () => request<AccountStats>('GET', '/cuenta/estadisticas'),
  rename: (name: string) => request<User>('PATCH', '/cuenta', { name }),
  /** Closes the session on every other device: how many were closed. */
  changePassword: (current: string, password: string) =>
    request<{ closed: number }>('PUT', '/cuenta/contrasena', { current, password }),
  logoutOthers: () => request<{ closed: number }>('DELETE', '/cuenta/sesiones'),
};

export const accountApi = {
  /**
   * Only with the terms and the privacy policy accepted (the box ticked): the server keeps it.
   * The account is logged in at once (its session); the link to confirm the email is sent too.
   */
  register: (name: string, email: string, password: string, acceptTerms: boolean) =>
    request<Session>('POST', '/cuenta/registro', { name, email, password, acceptTerms }),
  /** Confirms the email of the link: the account is logged in. */
  verify: (token: string) => request<Session>('POST', '/cuenta/verificar', { token }),
  resendVerification: (email: string) =>
    request<Message>('POST', '/cuenta/reenviar-confirmacion', { email }),
  requestPasswordReset: (email: string) => request<Message>('POST', '/cuenta/recuperar', { email }),
  resetPassword: (token: string, password: string) =>
    request<Message>('POST', '/cuenta/restablecer', { token, password }),
};
