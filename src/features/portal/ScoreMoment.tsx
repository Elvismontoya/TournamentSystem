import { Trophy } from 'lucide-react';
import type { LiveMatchView, Side } from '../../api/broadcast.ts';
import { useRiseCount } from './useChangeCount.ts';

/**
 * A set or the match just won, told over a table's header (which must be `relative
 * overflow-hidden`): «Set para …» with the set's score, in blue; «Ganó …» with the sets, in
 * green. It drops in when it happens (not when the page opens) and goes back up after a few
 * seconds; an undone point doesn't bring it.
 */
export function ScoreMoment({ match, big = false }: { match: LiveMatchView; big?: boolean }) {
  const { state } = match;
  // A set ending adds one; the match ending adds one more (both at once on its last point).
  const moment = useRiseCount(state.sets.length + (state.finished ? 1 : 0));
  const last = state.sets.at(-1);
  if (moment === 0 || !last) return null;

  const winner = state.finished ? state.winner : null;
  const ended = winner !== null;
  const side: Side = winner ?? (last[0] > last[1] ? 0 : 1);
  const other: Side = side === 0 ? 1 : 0;
  const score = ended ? state.setsWon : last;
  return (
    <output
      key={moment}
      className={`score-moment pointer-events-none absolute inset-0 z-10 flex items-center gap-2 font-semibold text-white ${
        ended ? 'bg-court-win' : 'bg-court-blue'
      } ${big ? 'px-5 text-base' : 'px-4 text-sm'}`}
    >
      {ended && <Trophy className="size-4 shrink-0" aria-hidden="true" />}
      <span className="min-w-0 truncate">
        {ended ? 'Ganó' : 'Set para'} {match.players[side].join(' / ')}
      </span>
      <span
        className={`ml-auto shrink-0 font-poster tracking-wide tabular-nums ${big ? 'text-2xl' : 'text-lg'}`}
      >
        {score[side]}–{score[other]}
      </span>
    </output>
  );
}
