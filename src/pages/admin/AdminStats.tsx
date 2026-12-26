import { Activity, CalendarClock, Radio, Trophy, UsersRound } from 'lucide-react';
import type { PlatformStats } from '../../api/admin.ts';
import { Card } from '../../components/ui/Card.tsx';
import { Figure, MonthBars, ShareBars, StatTitle } from '../../components/ui/stats.tsx';
import { dateText, PLAN_LABEL } from '../../features/auth/roles.ts';

// The superuser's statistics: accounts (new per month, active, confirmed, suspended),
// subscriptions (by plan, ending soon, lapsed), tournaments (per month, by sport, matches) and
// the live broadcasts (the charts: components/ui/stats.tsx).

/** «45 %» of `part` in `whole` (0 when there is none). */
const percent = (part: number, whole: number) =>
  `${String(whole === 0 ? 0 : Math.round((part / whole) * 100))} %`;

export function AdminStats({ stats }: { stats: PlatformStats }) {
  const { accounts, subscriptions, tournaments, live } = stats;
  const subscribed = subscriptions.mensual + subscriptions.anual + subscriptions.sinVencimiento;
  return (
    <section aria-label="Estadísticas" className="flex flex-col gap-4">
      <Card>
        <StatTitle icon={UsersRound}>Cuentas</StatTitle>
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
          <StatTitle icon={Activity}>Suscripciones activas</StatTitle>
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
          <StatTitle icon={CalendarClock}>Vencen en los próximos 7 días</StatTitle>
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
        <StatTitle icon={Trophy}>Torneos</StatTitle>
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
              empty="Aún no hay torneos."
            />
          </div>
        </div>
      </Card>

      <Card>
        <StatTitle icon={Radio}>Transmisiones</StatTitle>
        <div className="grid grid-cols-2 gap-x-6 gap-y-5">
          <Figure value={live.onAir} label="mesas al aire ahora" />
          <Figure value={live.broadcasters} label="cuentas transmisoras" />
        </div>
      </Card>
    </section>
  );
}
