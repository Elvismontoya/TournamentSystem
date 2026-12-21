import type { ReactNode } from 'react';
import { withDefaults } from './classes.ts';

/**
 * A page's header as a framed cover: its photo inside a card (the page's width, the same corners
 * and hairline border as every surface), dimmed on the left where the text sits, so the
 * name and its details read on any part of the photo. First thing on the page, under the top
 * bar (not behind it): the photo gives the page its place without spreading over the work.
 * Room under it before the page's content, unless it is given its own (mb-0).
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
  /** Less room: a slim cover (a tournament, a broadcast) instead of a big header. */
  compact?: boolean;
}) {
  return (
    <header
      className={`page-container pt-4 sm:pt-6 ${withDefaults(className, [[/^mb-/, 'mb-6 sm:mb-8']])}`}
    >
      <div className="relative isolate overflow-hidden rounded-3xl border border-white/[0.08] bg-neutral-900 shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]">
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
          className="absolute inset-0 -z-10 bg-neutral-950/55 bg-linear-to-r from-neutral-950/95 via-neutral-950/75 to-neutral-950/20 sm:bg-transparent"
        />
        {/* The brand's tone over the photo: a cobalt light from the top left. */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_left,rgb(31_45_230/0.32),transparent_60%)]"
        />
        {/* A little darker at the foot, where the details and the actions sit. */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 -z-10 h-1/2 bg-linear-to-t from-neutral-950/60 to-transparent"
        />
        {/* text-on-photo: a soft shadow under every line, readable on any part of the photo. */}
        <div
          className={`relative text-on-photo ${
            compact ? 'px-5 py-6 sm:px-8 sm:py-8' : 'px-5 py-10 sm:px-10 sm:py-16'
          }`}
        >
          {children}
        </div>
      </div>
    </header>
  );
}
