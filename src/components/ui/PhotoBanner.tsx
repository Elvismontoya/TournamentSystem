import type { ReactNode } from 'react';

/**
 * A page's header on a dark photo with film grain, as on the home page: the content sits on the
 * lower left, over a gradient that keeps it readable.
 */
export function PhotoBanner({
  src,
  children,
  className = '',
  compact = false,
}: {
  src: string;
  children: ReactNode;
  className?: string;
  /** Less padding: a slim strip instead of a big header. */
  compact?: boolean;
}) {
  return (
    <header
      className={`grain relative isolate overflow-hidden rounded-3xl border border-white/10 ${className}`}
    >
      <img
        src={src}
        alt=""
        fetchPriority="high"
        className="hero-zoom absolute inset-0 -z-20 size-full object-cover"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-linear-to-r from-neutral-950/95 via-neutral-950/75 to-neutral-950/30"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 -z-10 h-1/2 bg-linear-to-t from-neutral-950/80 to-transparent"
      />
      <div
        className={`relative ${compact ? 'px-5 py-4 sm:px-7 sm:py-5' : 'px-6 py-7 sm:px-10 sm:py-9'}`}
      >
        {children}
      </div>
    </header>
  );
}
