import type { LiveMatchView } from '../../api/broadcast.ts';

/**
 * How a table's video is offered: `live` (its match is being played: red, «en vivo»), `ready`
 * (its match is loaded, not started yet: red), `quiet` (nothing being played on it: plain, the
 * red only in its icon).
 */
export type WatchState = 'live' | 'ready' | 'quiet';

/** The state of the video of a table, by the match on it now. */
export function watchState(match: LiveMatchView | null | undefined): WatchState {
  if (!match || match.state.finished) return 'quiet';
  return match.state.started ? 'live' : 'ready';
}
