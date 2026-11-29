import type { ReactNode } from 'react';

type Tone = 'neutral' | 'primary' | 'secondary' | 'tertiary';

const TONES: Record<Tone, string> = {
  neutral: 'bg-white/10 text-neutral-200',
  primary: 'bg-primary-500/20 text-primary-200',
  secondary: 'bg-secondary-500/20 text-secondary-300',
  tertiary: 'bg-tertiary-500/20 text-tertiary-300',
};

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 font-display text-[11px] font-semibold tracking-wider uppercase backdrop-blur-md ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
