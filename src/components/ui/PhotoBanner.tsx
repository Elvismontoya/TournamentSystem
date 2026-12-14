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
      {/* Darker on the left, where the text is. On a phone the text spans the whole width, so
          the photo is dimmed evenly under the gradient (its background colour). */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-neutral-950/45 bg-linear-to-r from-neutral-950/90 via-neutral-950/65 to-neutral-950/25 sm:bg-transparent"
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
      {/* text-on-photo: a soft shadow under every line, readable on any part of the photo. */}
      <div
        className={`page-container relative text-on-photo ${compact ? 'pt-8 pb-10 sm:pt-10 sm:pb-12' : 'pt-12 pb-16 sm:pt-16 sm:pb-24'}`}
      >
        {children}
      </div>
    </header>
  );
}
