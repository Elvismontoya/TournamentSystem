import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

// Pieces of the statistics (the superuser's panel and Mi perfil): a big number, a card's title,
// bars per month and shares as horizontal bars. Plain bars: a handful of numbers, no chart
// library.

const monthName = new Intl.DateTimeFormat('es-CO', { month: 'short', timeZone: 'UTC' });

/** «dic.» for «2026-12». */
const monthLabel = (month: string) => monthName.format(new Date(`${month}-15T12:00:00Z`));

/** A big number with what it counts. */
export function Figure({ value, label, note }: { value: ReactNode; label: string; note?: string }) {
  return (
    <div>
      <p className="font-display text-3xl font-semibold tracking-[-0.03em] text-white tabular-nums">
        {typeof value === 'number' ? value.toLocaleString('es') : value}
      </p>
      <p className="mt-0.5 text-sm text-neutral-400">{label}</p>
      {note && <p className="mt-0.5 text-xs text-neutral-500">{note}</p>}
    </div>
  );
}

/** A statistics card's title, with its icon. */
export function StatTitle({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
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
export function MonthBars({
  label,
  months,
}: {
  label: string;
  months: { month: string; count: number }[];
}) {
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

/** Shares of a whole, as horizontal bars (tournaments by sport); `empty` when there are none. */
export function ShareBars({
  items,
  empty,
}: {
  items: { label: string; count: number }[];
  empty: string;
}) {
  const highest = Math.max(1, ...items.map((item) => item.count));
  if (items.length === 0) return <p className="text-sm text-neutral-500">{empty}</p>;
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
