// Pieces of the public pages (their own look, apart from the app's): a scoreboard's tiles, the
// «en vivo» mark, a section's title, an empty state, a side's name.
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * A number on a tile, as a table's scoreboard shows it: `blue` (sets), `ball` (the points of
 * the set being played), `light` (a finished set, or what isn't being played).
 */
export function ScoreTile({
  value,
  tone = 'blue',
  size = 'md',
  label,
}: {
  value: number | string;
  tone?: 'blue' | 'ball' | 'light' | 'win';
  size?: 'sm' | 'md' | 'lg';
  /** What the number is, for screen readers ("Sets", "Puntos"). */
  label?: string;
}) {
  const tones = {
    blue: 'bg-court-deep text-white',
    ball: 'bg-court-ball text-white',
    light: 'bg-court-bg text-court-ink',
    win: 'bg-court-win text-white',
  };
  const sizes = {
    sm: 'h-7 min-w-7 px-1 text-base',
    md: 'h-10 min-w-10 px-1.5 text-2xl',
    lg: 'h-14 min-w-14 px-2 text-4xl',
  };
  return (
    <span
      aria-label={label === undefined ? undefined : `${label}: ${String(value)}`}
      className={`inline-grid place-items-center rounded-md font-poster leading-none tabular-nums ${tones[tone]} ${sizes[size]}`}
    >
      {value}
    </span>
  );
}

/** «En vivo», with its pulsing dot (still when motion is reduced). */
export function LiveMark({
  text = 'En vivo',
  inverse = false,
}: {
  text?: string;
  inverse?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
        inverse ? 'bg-white text-court-ball' : 'bg-court-ball text-white'
      }`}
    >
      <span className="relative flex size-2">
        <span
          className={`absolute inline-flex size-full rounded-full opacity-75 motion-safe:animate-ping ${
            inverse ? 'bg-court-ball' : 'bg-white'
          }`}
        />
        <span
          className={`relative inline-flex size-2 rounded-full ${inverse ? 'bg-court-ball' : 'bg-white'}`}
        />
      </span>
      {text}
    </span>
  );
}

/** A section of a page: its title, an optional action at the right, and its content. */
export function PortalSection({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3">
        <h2 className="font-display text-lg font-semibold text-court-ink">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Nothing to show yet: what it is and what comes. */
export function PortalEmpty({
  icon: Icon,
  title,
  text,
  children,
}: {
  icon: LucideIcon;
  title: string;
  text?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-court-line bg-court-surface px-6 py-10 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-court-bg text-court-blue">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <p className="font-display text-base font-semibold text-court-ink">{title}</p>
      {text && <p className="max-w-sm text-sm text-court-muted">{text}</p>}
      {children}
    </div>
  );
}

/** A side's name, and its league's code after it. */
export function SideName({
  name,
  code,
  strong = false,
  muted = false,
}: {
  name: string;
  code: string | null;
  strong?: boolean;
  muted?: boolean;
}) {
  return (
    <span className="flex min-w-0 items-baseline gap-1.5">
      <span
        className={`truncate ${strong ? 'font-semibold text-court-ink' : ''} ${
          muted ? 'text-court-muted' : 'text-court-ink'
        }`}
      >
        {name}
      </span>
      {code && <span className="shrink-0 text-xs text-court-muted">{code}</span>}
    </span>
  );
}

/** A loading state of the public pages. */
export function PortalLoading({ label }: { label: string }) {
  return (
    <div className="grid min-h-[50svh] place-items-center" role="status">
      <span className="flex flex-col items-center gap-3 text-sm text-court-muted">
        <span className="size-8 rounded-full border-4 border-court-line border-t-court-blue motion-safe:animate-spin" />
        {label}
      </span>
    </div>
  );
}
