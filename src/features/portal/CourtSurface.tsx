import type { ReactNode } from 'react';

/**
 * A table tennis table seen from above, as the ground of a scoreboard: the white edge line, the
 * faint centre line of each half and the net across the middle, drawn behind `children`.
 * `live`: the blue table (a match being played); `quiet`: the same lines, faint, on the raised
 * surface (what isn't being played).
 */
export function CourtSurface({
  tone = 'live',
  className = '',
  children,
}: {
  tone?: 'live' | 'quiet';
  className?: string;
  children: ReactNode;
}) {
  const live = tone === 'live';
  return (
    <div
      className={`relative isolate overflow-hidden ${
        live ? 'bg-linear-to-b from-court-blue to-court-deep' : 'bg-court-raise'
      } ${className}`}
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        {/* The edge and centre lines, a little inside the table's border. */}
        <svg
          className={`absolute inset-2 size-[calc(100%-1rem)] overflow-visible sm:inset-3 sm:size-[calc(100%-1.5rem)] ${
            live ? 'text-white' : 'text-court-line'
          }`}
          fill="none"
        >
          <rect width="100%" height="100%" stroke="currentColor" strokeWidth="3" />
          <line
            x1="0"
            y1="50%"
            x2="100%"
            y2="50%"
            stroke="currentColor"
            strokeOpacity={live ? 0.35 : 0.8}
            strokeWidth="2"
          />
        </svg>
        {/* The net, from edge to edge. */}
        <svg className="absolute inset-0 size-full text-court-bg" fill="none">
          <line
            x1="50%"
            y1="0"
            x2="50%"
            y2="100%"
            stroke="currentColor"
            strokeOpacity={live ? 0.85 : 1}
            strokeWidth="6"
          />
        </svg>
      </span>
      {children}
    </div>
  );
}
