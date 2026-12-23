import type { LiveMatchView, Side } from '../../api/broadcast.ts';
import { useRiseCount } from './useChangeCount.ts';

/** What a live scoreboard shows of one side, and the counters that replay its effects. */
export interface BoardSideState {
  /** The match ended and this side won it. */
  won: boolean;
  /** This side serves the next point (never once the match ended). */
  serving: boolean;
  /** Times this side won a point since the page opened: the key of its flash (0: none yet). */
  scored: number;
  /** 1 once the match ended in front of you: the winner's fill sweeps in (0: it was over). */
  ended: number;
}

/**
 * One side of a live match, as the big scoreboards draw it (the table's page and the court):
 * who won, who serves, and when to light the side up for a point won or the match ended.
 */
export function useBoardSide(match: LiveMatchView, side: Side): BoardSideState {
  const { state } = match;
  const won = state.finished && state.winner === side;
  const serving = !state.finished && state.server?.side === side;
  const total = state.sets.reduce((sum, set) => sum + set[side], 0) + state.points[side];
  const scored = useRiseCount(total);
  const ended = useRiseCount(state.finished ? 1 : 0);
  return { won, serving, scored, ended };
}
