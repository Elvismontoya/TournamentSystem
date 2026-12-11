import type { ReactNode } from 'react';

// Small pieces shared by the home page's sections.

/** Green "live" dot, as in the buttons and the eyebrows. */
export function LiveDot() {
  return (
    <span className="relative flex size-2" aria-hidden="true">
      <span className="absolute inline-flex size-full animate-ping rounded-full bg-secondary-400 opacity-60 motion-reduce:hidden" />
      <span className="relative inline-flex size-2 rounded-full bg-secondary-400" />
    </span>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="font-display text-xs font-semibold tracking-[0.2em] text-neutral-400 uppercase">
      {children}
    </p>
  );
}
