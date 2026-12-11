import { Medal } from 'lucide-react';
import type { CSSProperties } from 'react';
import {
  isPair,
  isTeam,
  participantBib,
  participantDelegation,
  participantName,
  type RankingEntry,
} from '../../api/types.ts';
import { ButtonLink } from '../../components/ui/ButtonLink.tsx';
import { PlayerBib } from '../groupStage/PlayerBadges.tsx';
import { seenRowKey, useSeenChanges } from '../tournament/seenStandings.ts';

/** Medal colors for the podium (1st, 2nd, 3rd); everyone else gets a plain number. */
const PODIUM_TONES: Partial<Record<number, string>> = {
  1: 'bg-tertiary-500/20 text-tertiary-200',
  2: 'bg-neutral-500/25 text-neutral-100',
  3: 'bg-orange-500/20 text-orange-300',
};

interface FinalRankingProps {
  ranking: RankingEntry[];
  /** Show only the first N lines, with a link to the full ranking. */
  limit?: number;
  /** Where the full ranking is (used with `limit`). */
  fullTo?: string;
  /**
   * Place of each player as the federation writes it ("1", "5 a 8", "17 a 32"…), by player
   * id. Left out: the server's position.
   */
  labels?: Map<string, string>;
  /**
   * Names the ranking for what was last seen of it (see seenStandings): the rows that moved
   * since then slide from their old line, and those whose place changed blink once.
   */
  seenKey?: string;
}

/** "1.º", or the range as it is ("5 a 8"). */
const placeText = (label: string) => (label.includes(' a ') ? label : `${label}.º`);

/**
 * Final ranking computed by the server: shared places show the same label, as a range for
 * each round ("5 a 8" for every quarterfinal loser), like the federation's books.
 */
export function FinalRanking({ ranking, limit, fullTo, labels, seenKey }: FinalRankingProps) {
  const visible = limit === undefined ? ranking : ranking.slice(0, limit);
  const hidden = ranking.length - visible.length;
  const placeOf = (entry: RankingEntry) => labels?.get(entry.player.id) ?? String(entry.position);
  const changes = useSeenChanges(
    seenKey ?? null,
    ranking.map((entry, line) => ({ id: entry.player.id, place: placeOf(entry), line })),
  );

  return (
    <div className="overflow-x-auto rounded-3xl border border-white/10 bg-neutral-900/45">
      <table className="w-full text-sm">
        <caption className="sr-only">Clasificación final del torneo</caption>
        <thead>
          <tr className="border-b border-white/10 text-left font-display text-xs tracking-wider text-neutral-500 uppercase">
            <th scope="col" className="w-24 py-3 pr-1 pl-4 font-medium sm:pl-5">
              Puesto
            </th>
            <th scope="col" className="px-3 py-3 font-medium">
              {ranking.some((entry) => isTeam(entry.player))
                ? 'Equipo'
                : ranking.some((entry) => isPair(entry.player))
                  ? 'Pareja'
                  : 'Jugador'}
            </th>
            <th scope="col" className="hidden px-3 py-3 font-medium sm:table-cell">
              Llegó a
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10">
          {visible.map((entry, line) => {
            const tone = PODIUM_TONES[entry.position];
            const id = entry.player.id;
            // Lines it moved (up is positive): it slides from there, one row height per line.
            const from = changes.from.get(id);
            const shift = from === undefined ? 0 : from - line;
            return (
              <tr
                key={seenRowKey(id, changes)}
                className={`${shift !== 0 ? 'row-move' : ''} ${changes.changed.has(id) ? 'row-blink' : ''}`}
                style={shift !== 0 ? ({ '--shift': String(shift) } as CSSProperties) : undefined}
              >
                <td className="py-3 pr-1 pl-4 sm:pl-5">
                  <span
                    className={`inline-flex h-7 min-w-9 items-center justify-center gap-1 rounded-md px-1.5 font-display text-xs font-bold whitespace-nowrap tabular-nums ${
                      tone ?? 'text-neutral-400'
                    }`}
                  >
                    {tone && <Medal className="size-3.5" aria-hidden="true" />}
                    {placeText(placeOf(entry))}
                  </span>
                </td>
                <td className="px-3 py-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <PlayerBib value={participantBib(entry.player)} />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-white">
                        {participantName(entry.player)}
                      </p>
                      <p className="truncate text-xs text-neutral-500">
                        {participantDelegation(entry.player)}
                        <span className="sm:hidden">
                          {participantDelegation(entry.player) ? ' · ' : ''}
                          {entry.reached}
                        </span>
                      </p>
                    </div>
                  </div>
                </td>
                <td className="hidden px-3 py-3 text-neutral-300 sm:table-cell">{entry.reached}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {hidden > 0 && fullTo && (
        <div className="flex items-center justify-between gap-3 border-t border-white/10 px-5 py-3 text-xs text-neutral-500">
          <span>Y {hidden} más.</span>
          <ButtonLink to={fullTo} variant="ghost" className="h-8 px-3 text-xs">
            Ver completa
          </ButtonLink>
        </div>
      )}
    </div>
  );
}
