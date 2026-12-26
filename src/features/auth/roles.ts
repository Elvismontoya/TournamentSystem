// How roles and subscriptions are named on screen.
import type { Role, Subscription, SubscriptionPlan } from '../../api/auth.ts';

export const ROLE_LABEL: Record<Role, string> = {
  visor: 'Visor',
  organizador: 'Organizador',
  superusuario: 'Superusuario',
};

export const PLAN_LABEL: Record<SubscriptionPlan, string> = {
  mensual: 'Mensual',
  anual: 'Anual',
  sin_vencimiento: 'Sin vencimiento',
};

const longDate = new Intl.DateTimeFormat('es-CO', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'America/Bogota',
});

/** «Hasta el 23 de enero de 2027», or «Sin vencimiento». */
export function subscriptionEnd(subscription: Subscription): string {
  return subscription.until === null
    ? 'Sin vencimiento'
    : `Hasta el ${longDate.format(new Date(subscription.until))}`;
}

/** A date as «23 de diciembre de 2026». */
export const dateText = (iso: string): string => longDate.format(new Date(iso));

/** The last day of a suspension that ends at `until` (the midnight after that day, in Colombia). */
export const suspensionLastDay = (until: string): string =>
  longDate.format(new Date(Date.parse(until) - 1));

/** «Suspendida hasta el 10 de enero de 2027», or «Bloqueada» (no end). */
export const suspensionLabel = (suspension: { until: string | null }): string =>
  suspension.until === null
    ? 'Bloqueada'
    : `Suspendida hasta el ${suspensionLastDay(suspension.until)}`;
