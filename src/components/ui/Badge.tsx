import type { ReactNode } from 'react';

type Tone = 'neutral' | 'primary' | 'secondary' | 'tertiary' | 'danger';

const TONES: Record<Tone, string> = {
  neutral: 'bg-white/[0.06] text-neutral-200 ring-white/10',
  primary: 'bg-primary-500/[0.12] text-primary-200 ring-primary-400/25',
  secondary: 'bg-secondary-500/[0.12] text-secondary-300 ring-secondary-400/25',
  tertiary: 'bg-tertiary-500/[0.12] text-tertiary-300 ring-tertiary-400/25',
  danger: 'bg-red-500/[0.12] text-red-300 ring-red-400/25',
};

/** A small state label (Borrador, Inscripciones, En juego…): a tinted chip with a hairline ring. */
export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex h-6 shrink-0 items-center gap-1.5 rounded-lg px-2 font-display text-xs font-medium ring-1 ring-inset ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
