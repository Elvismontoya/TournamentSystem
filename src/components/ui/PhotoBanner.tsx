import type { ReactNode } from 'react';

/**
 * A page's header on a dark photo with film grain, as on the home page. Edge to edge and up
 * behind the top bar (which is see-through at the top of the page), so both read as one; the
 * photo melts into the page's background at the bottom. The content sits on the lower left,
 * lined up with the page's, over gradients that keep it (and the bar) readable. Goes outside
 * the page's container, first thing on the page.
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
    // -mt-16: up behind the top bar (h-16); pt-16 gives that room back to the content.
    <header className={`grain relative isolate -mt-16 overflow-hidden pt-16 ${className}`}>
      <img
        src={src}
        alt=""
        fetchPriority="high"
        className="hero-zoom absolute inset-0 -z-20 size-full object-cover"
      />
      {/* Darker on the left, where the text is. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-linear-to-r from-neutral-950/90 via-neutral-950/65 to-neutral-950/25"
      />
      {/* Behind the top bar: its logo and links stay readable. */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 -z-10 h-32 bg-linear-to-b from-canvas/80 to-transparent"
      />
      {/* Into the page's background: no edge between the photo and what follows. */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 -z-10 h-2/3 bg-linear-to-t from-canvas via-canvas/70 to-transparent"
      />
      <div
        className={`page-container relative ${compact ? 'pt-6 pb-8 sm:pt-8 sm:pb-10' : 'pt-10 pb-14 sm:pt-14 sm:pb-20'}`}
      >
        {children}
      </div>
    </header>
  );
}
