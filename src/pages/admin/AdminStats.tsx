import { Activity, CalendarClock, Radio, Trophy, UsersRound } from 'lucide-react';
import type { ReactNode } from 'react';
import type { MonthCount, PlatformStats } from '../../api/admin.ts';
import { Card } from '../../components/ui/Card.tsx';
import { dateText, PLAN_LABEL } from '../../features/auth/roles.ts';

// The superuser's statistics: accounts (new per month, active, confirmed, suspended),
// subscriptions (by plan, ending soon, lapsed), tournaments (per month, by sport, matches) and
// the live broadcasts. Charts are plain bars: a handful of numbers, no chart library.

const monthName = new Intl.DateTimeFormat('es-CO', { month: 'short', timeZone: 'UTC' });

/** «dic.» for «2026-12». */
const monthLabel = (month: string) => monthName.format(new Date(`${month}-15T12:00:00Z`));

/** «45 %» of `part` in `whole` (0 when there is none). */
const percent = (part: number, whole: number) =>
  `${String(whole === 0 ? 0 : Math.round((part / whole) * 100))} %`;

/** A big number with what it counts. */
function Figure({ value, label, note }: { value: ReactNode; label: string; note?: string }) {
  return (
    <div>
      <p className="font-display text-3xl font-semibold tracking-[-0.03em] text-white tabular-nums">
        {value}
      </p>
      <p className="mt-0.5 text-sm text-neutral-400">{label}</p>
      {note && <p className="mt-0.5 text-xs text-neutral-500">{note}</p>}
    </div>
  );
}

/** A card's title, with its icon. */
function CardTitle({ icon: Icon, children }: { icon: typeof Activity; children: ReactNode }) {
  return (
    <h2 className="mb-5 flex items-center gap-2 font-display text-base font-semibold text-white">
      <span className="grid size-8 place-items-center rounded-lg bg-primary-500/15 text-primary-200">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      {children}
    </h2>
  );
}

/** How many per month, as bars (the current month last, in the brand's blue). */
function MonthBars({ label, months }: { label: string; months: MonthCount[] }) {
  const highest = Math.max(1, ...months.map((month) => month.count));
  return (
    <figure>
      <figcaption className="mb-3 text-sm font-medium text-neutral-300">{label}</figcaption>
      <ol className="flex h-40 items-end gap-2 sm:gap-3">
        {months.map((month, index) => {
          const current = index === months.length - 1;
          return (
            <li key={month.month} className="flex h-full flex-1 flex-col items-center justify-end">
              <span className="mb-1 text-xs font-semibold text-neutral-200 tabular-nums">
                {month.count}
              </span>
              <span
                aria-hidden="true"
                style={{ height: `${String(Math.max(4, (month.count / highest) * 100))}%` }}
                className={`w-full max-w-12 rounded-t-lg ${
                  current ? 'bg-linear-to-t from-primary-600 to-primary-400' : 'bg-white/[0.09]'
                }`}
              />
              <span className="mt-2 text-xs text-neutral-500 capitalize">
                {monthLabel(month.month)}
                <span className="sr-only">: {month.count}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}

/** Shares of a whole, as horizontal bars (tournaments by sport). */
function ShareBars({ items }: { items: { label: string; count: number }[] }) {
  const highest = Math.max(1, ...items.map((item) => item.count));
  if (items.length === 0) return <p className="text-sm text-neutral-500">Aún no hay torneos.</p>;
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => (
        <li key={item.label}>
          <div className="mb-1 flex justify-between gap-3 text-sm">
            <span className="text-neutral-200">{item.label}</span>
            <span className="font-semibold text-white tabular-nums">{item.count}</span>
          </div>
          <span aria-hidden="true" className="block h-2 rounded-full bg-white/[0.06]">
            <span
              style={{ width: `${String((item.count / highest) * 100)}%` }}
              className="block h-full rounded-full bg-primary-500"
            />
          </span>
        </li>
      ))}
    </ul>
  );
}

export function AdminStats({ stats }: { stats: PlatformStats }) {
  const { accounts, subscriptions, tournaments, live } = stats;
  const subscribed = subscriptions.mensual + subscriptions.anual + subscriptions.sinVencimiento;
  return (
    <section aria-label="Estadísticas" className="flex flex-col gap-4">
      <Card>
        <CardTitle icon={UsersRound}>Cuentas</CardTitle>
        <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-5">
          <Figure value={accounts.total} label="en total" />
          <Figure
            value={accounts.active7}
            label="activas esta semana"
            note={`${percent(accounts.active7, accounts.total)} de las cuentas`}
          />
          <Figure value={accounts.active30} label="activas en 30 días" />
          <Figure
            value={percent(accounts.verified, accounts.total)}
            label="con correo confirmado"
            note={`${String(accounts.verified)} de ${String(accounts.total)}`}
          />
          <Figure value={accounts.suspended} label="suspendidas" />
        </div>
        <p className="mt-4 text-xs text-neutral-500">
          «Activa» es una cuenta que entró o usó la plataforma en ese tiempo. Se cuenta desde que se
          empezó a registrar el último acceso.
        </p>
        <div className="mt-6">
          <MonthBars label="Cuentas nuevas por mes" months={stats.signups} />
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle icon={Activity}>Suscripciones activas</CardTitle>
          <div className="grid grid-cols-2 gap-x-6 gap-y-5">
            <Figure value={subscriptions.mensual} label={PLAN_LABEL.mensual} />
            <Figure value={subscriptions.anual} label={PLAN_LABEL.anual} />
            <Figure value={subscriptions.sinVencimiento} label={PLAN_LABEL.sin_vencimiento} />
            <Figure
              value={subscriptions.lapsed30}
              label="vencidas en 30 días"
              note="Sin renovar todavía"
            />
          </div>
          <p className="mt-4 text-xs text-neutral-500">
            {subscribed} {subscribed === 1 ? 'organizador' : 'organizadores'} en total.
          </p>
        </Card>

        <Card>
          <CardTitle icon={CalendarClock}>Vencen en los próximos 7 días</CardTitle>
          {stats.expiring.length === 0 ? (
            <p className="text-sm text-neutral-400">Ninguna suscripción vence esta semana.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-white/[0.06]">
              {stats.expiring.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-neutral-100">{item.name}</p>
                    <p className="truncate text-xs text-neutral-500">{item.email}</p>
                  </div>
                  <p className="shrink-0 text-right text-xs text-neutral-300">
                    {PLAN_LABEL[item.plan]}
                    <br />
                    {dateText(item.until)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <CardTitle icon={Trophy}>Torneos</CardTitle>
        <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
          <Figure value={tournaments.total} label="creados" />
          <Figure value={tournaments.finished} label="terminados" />
          <Figure value={tournaments.registered} label="inscripciones" />
          <Figure value={tournaments.matchesPlayed} label="partidos jugados" />
        </div>
        <div className="mt-6 grid gap-8 lg:grid-cols-[3fr_2fr]">
          <MonthBars label="Torneos creados por mes" months={tournaments.created} />
          <div>
            <p className="mb-3 text-sm font-medium text-neutral-300">Por deporte</p>
            <ShareBars
              items={tournaments.bySport.map((item) => ({ label: item.sport, count: item.count }))}
            />
          </div>
        </div>
      </Card>

      <Card>
        <CardTitle icon={Radio}>Transmisiones</CardTitle>
        <div className="grid grid-cols-2 gap-x-6 gap-y-5">
          <Figure value={live.onAir} label="mesas al aire ahora" />
          <Figure value={live.broadcasters} label="cuentas transmisoras" />
        </div>
      </Card>
    </section>
  );
}
