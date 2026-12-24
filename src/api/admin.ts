// The superuser's panel (/api/admin): the platform's accounts and tournaments, and each
// account's subscription activated or ended by hand (until the payment gateway).
import type { Role, Subscription, SubscriptionPlan } from './auth.ts';
import { request } from './client.ts';

export interface PlatformTotals {
  accounts: number;
  visors: number;
  organizers: number;
  superusers: number;
  tournaments: number;
  publicTournaments: number;
}

export interface AdminAccount {
  id: string;
  name: string;
  email: string;
  verified: boolean;
  /** When it signed up (ISO). */
  created: string;
  role: Role;
  subscription: Subscription | null;
  tournaments: number;
  /** Tournaments whose broadcast it was shared. */
  broadcasts: number;
}

export interface AdminTournament {
  slug: string;
  name: string;
  startDate: string | null;
  endDate: string | null;
  created: string;
  registered: number;
  /** Its public link's code (null: not public). */
  publicCode: string | null;
  owner: { id: string; name: string; email: string };
  /** Its owner's subscription is active (else it is read only). */
  editable: boolean;
}

export interface PageOf<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

const query = (values: Record<string, string | number | null>) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== null && value !== '') params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : '';
};

/** Throws ApiError (a 404 for any account that isn't the superuser). */
export const adminApi = {
  totals: () => request<PlatformTotals>('GET', '/admin'),
  accounts: (search: string, role: Role | null, page: number) =>
    request<PageOf<AdminAccount>>(
      'GET',
      `/admin/cuentas${query({ buscar: search, rol: role, pagina: page })}`,
    ),
  activate: (userId: string, plan: SubscriptionPlan) =>
    request<AdminAccount>('POST', `/admin/cuentas/${encodeURIComponent(userId)}/suscripcion`, {
      plan,
    }),
  /** Confirms the account's email by hand (its link didn't arrive): it can create tournaments. */
  confirm: (userId: string) =>
    request<AdminAccount>('POST', `/admin/cuentas/${encodeURIComponent(userId)}/confirmar`),
  deactivate: (userId: string) =>
    request<AdminAccount>('DELETE', `/admin/cuentas/${encodeURIComponent(userId)}/suscripcion`),
  tournaments: (search: string, page: number) =>
    request<PageOf<AdminTournament>>(
      'GET',
      `/admin/torneos${query({ buscar: search, pagina: page })}`,
    ),
};
