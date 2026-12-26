// The superuser's panel (/api/admin): the platform's accounts and tournaments, its statistics,
// each account's subscription activated or ended by hand (until the payment gateway), and
// suspending an account (until a day, or blocked until lifted).
import type { Role, Subscription, SubscriptionPlan } from './auth.ts';
import { request } from './client.ts';

export interface PlatformTotals {
  accounts: number;
  visors: number;
  organizers: number;
  superusers: number;
  /** Accounts suspended now. */
  suspended: number;
  tournaments: number;
  publicTournaments: number;
}

/** An account's active suspension. */
export interface Suspension {
  /** ISO dates; `until` is when it ends by itself (null: blocked until lifted). */
  since: string;
  until: string | null;
  /** Shown to the account when it tries to log in. */
  reason: string;
}

/** One suspension of an account's history. */
export interface SuspensionRecord {
  since: string;
  until: string | null;
  reason: string;
  /** Who suspended it, and who lifted it by hand (when). */
  by: string | null;
  lifted: string | null;
  liftedBy: string | null;
  active: boolean;
}

/** What the account list can be narrowed to: a role, or the suspended accounts. */
export type AccountFilter = Role | 'suspendida';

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
  suspension: Suspension | null;
  /** Its last access (ISO; null: none recorded yet). */
  lastAccess: string | null;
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
  /** Its owner is suspended: out of sight for everyone but the superuser. */
  ownerSuspended: boolean;
}

/** How many in one month («2026-12»). */
export interface MonthCount {
  month: string;
  count: number;
}

/** The platform's statistics. */
export interface PlatformStats {
  accounts: {
    total: number;
    verified: number;
    suspended: number;
    /** Used in the last 7 and 30 days. */
    active7: number;
    active30: number;
  };
  /** Sign-ups per month, the last 6 (oldest first). */
  signups: MonthCount[];
  subscriptions: { mensual: number; anual: number; sinVencimiento: number; lapsed30: number };
  /** Subscriptions ending in the next 7 days. */
  expiring: { id: string; name: string; email: string; plan: SubscriptionPlan; until: string }[];
  tournaments: {
    total: number;
    finished: number;
    created: MonthCount[];
    bySport: { sport: string; count: number }[];
    registered: number;
    matchesPlayed: number;
  };
  live: { onAir: number; broadcasters: number };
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
  stats: () => request<PlatformStats>('GET', '/admin/estadisticas'),
  accounts: (search: string, role: AccountFilter | null, page: number) =>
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
  /**
   * Suspends the account until the end of `until` (YYYY-MM-DD, its last day), or blocks it
   * (null); the reason is shown to it when it tries to log in.
   */
  suspend: (userId: string, until: string | null, reason: string) =>
    request<AdminAccount>('POST', `/admin/cuentas/${encodeURIComponent(userId)}/suspension`, {
      until,
      reason,
    }),
  lift: (userId: string) =>
    request<AdminAccount>('DELETE', `/admin/cuentas/${encodeURIComponent(userId)}/suspension`),
  suspensions: (userId: string) =>
    request<SuspensionRecord[]>('GET', `/admin/cuentas/${encodeURIComponent(userId)}/suspensiones`),
  tournaments: (search: string, page: number) =>
    request<PageOf<AdminTournament>>(
      'GET',
      `/admin/torneos${query({ buscar: search, pagina: page })}`,
    ),
};
