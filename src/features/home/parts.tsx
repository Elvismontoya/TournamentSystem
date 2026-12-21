import type { ReactNode } from 'react';
import { revealTiming } from './reveal.ts';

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

/**
 * A line of a headline that rises into place from behind a slot (see `mask` in index.css),
 * when the `reveal` block around it is seen; `step` staggers it after the pieces before it.
 */
export function MaskLine({ children, step = 0 }: { children: ReactNode; step?: number }) {
  return (
    <span className="mask">
      <span className="mask-inner" style={revealTiming({ i: step })}>
        {children}
      </span>
    </span>
  );
}

/** The short line over a section's heading: the brand blue, in sentence case. */
export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="font-display text-sm font-semibold text-primary-300">{children}</p>;
}
