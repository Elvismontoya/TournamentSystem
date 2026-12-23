import { Play } from 'lucide-react';
import { watchUrl } from './links.ts';
import type { WatchState } from './watch.ts';

const SIZES = {
  sm: 'gap-1.5 rounded-full px-3 py-1.5 text-xs',
  md: 'gap-2 rounded-full px-4 py-2 text-sm',
  lg: 'gap-2.5 rounded-2xl px-5 py-4',
} as const;

/**
 * The way to a table's video on YouTube, the same everywhere: in YouTube's red while its match
 * is on («en vivo» once it is being played), plain once nothing is being played. It opens YouTube
 * in a new tab.
 */
export function WatchButton({
  video,
  state,
  size = 'md',
  label,
  className = '',
}: {
  video: string;
  state: WatchState;
  size?: keyof typeof SIZES;
  /** What it says (by default, whether it is live). */
  label?: string;
  className?: string;
}) {
  const red = state !== 'quiet';
  const text = label ?? (state === 'live' ? 'Ver en vivo en YouTube' : 'Ver en YouTube');
  return (
    <a
      href={watchUrl(video)}
      target="_blank"
      rel="noreferrer"
      className={`inline-flex shrink-0 items-center justify-center font-semibold transition active:scale-[0.97] ${SIZES[size]} ${
        red
          ? 'bg-court-youtube text-white shadow-[0_8px_24px_-10px_var(--color-court-youtube)] hover:bg-court-youtube-deep'
          : 'bg-court-surface text-court-ink ring-1 ring-court-line hover:bg-court-raise'
      } ${className}`}
    >
      <Play
        aria-hidden="true"
        className={`shrink-0 fill-current ${size === 'sm' ? 'size-3' : 'size-4'} ${
          red ? 'text-white' : 'text-court-youtube'
        }`}
      />
      {text}
      <span className="sr-only"> (se abre en una pestaña nueva)</span>
    </a>
  );
}
