import type { ReactNode } from 'react';
import {
  participantBib,
  participantDelegation,
  participantName,
  type Entrant,
  type KnockoutMatchView,
  type KnockoutView,
  type Participant,
} from '../../api/types.ts';
import { PlayerBib } from '../groupStage/PlayerBadges.tsx';
import { delegationCodeOf } from '../participants/delegations.ts';
import { matchNumber } from '../print/printing.ts';
import { knockoutResultText } from '../print/report.ts';

// The whole bracket laid out like the federation's book (and the printed sheet), with the
// app's colors: numbered positions on the left (Nr., name, league), the match ID between each
// pair, and each round's winners in the next column with the result under them, up to the
// champion.

/**
 * Height of each first-round pair (every column is spread over the same height): enough for
 * the match ID between the two lines.
 */
const PAIR_HEIGHT = 116;

/** A player (or where they come from) on a line. */
function Line({
  entrant,
  from,
  position,
  winner = false,
}: {
  entrant: Entrant | Participant | null;
  /** Shown while the player isn't known ("1.º G3", "Ganador #5"). */
  from: string;
  /** Bracket position (first column only). */
  position?: number;
  /** Highlights the champion. */
  winner?: boolean;
}) {
  const player =
    entrant === null
      ? null
      : 'kind' in entrant
        ? entrant.kind === 'player'
          ? entrant.player
          : null
        : entrant;
  const bye = entrant !== null && 'kind' in entrant && entrant.kind === 'bye';
  return (
    <div className="flex items-end gap-1.5">
      {position !== undefined && (
        <span className="w-5 shrink-0 text-right text-xs font-bold text-sky-300 tabular-nums">
          {position}
        </span>
      )}
      <div
        className={`flex h-7 min-w-0 flex-1 items-center gap-1.5 border-b px-1.5 text-sm ${
          winner
            ? 'border-tertiary-400 bg-tertiary-500/15'
            : player
              ? 'border-neutral-500 bg-neutral-800/70'
              : 'border-neutral-700'
        }`}
      >
        {player ? (
          <>
            <PlayerBib value={participantBib(player)} />
            <span
              className={`min-w-0 flex-1 truncate ${winner ? 'font-semibold text-white' : 'text-neutral-100'}`}
              title={`${participantName(player)} · ${participantDelegation(player)}`}
            >
              {participantName(player)}
            </span>
            <span className="shrink-0 font-display text-[11px] font-bold text-neutral-400">
              {delegationCodeOf(player)}
            </span>
          </>
        ) : (
          <span className="truncate text-xs text-neutral-500 italic">
            {bye ? 'Bye (pasa directo)' : from}
          </span>
        )}
      </div>
    </div>
  );
}

/** Result under a winner's line ("3 - 1 (7, -9, 6, 10)"). */
function Result({ match }: { match: KnockoutMatchView | undefined }) {
  const text = match ? knockoutResultText(match) : null;
  if (!text) return null;
  return (
    <p className="mt-0.5 inline-block rounded bg-tertiary-500/15 px-1.5 text-[11px] font-semibold text-tertiary-200 tabular-nums">
      {text}
    </p>
  );
}

/** A line, and the result that goes under it (winners only). */
interface Cell {
  line: ReactNode;
  note?: ReactNode;
}

/** A line centered on `top`, with its result hanging below (not moving the line). */
function Slot({ cell, top }: { cell: Cell; top: string }) {
  return (
    <div className={`absolute inset-x-0 -translate-y-1/2 ${top}`}>
      {cell.line}
      {cell.note && <div className="absolute top-full left-0">{cell.note}</div>}
    </div>
  );
}

/** One match of a column: its two lines joined by the bracket, with its match ID. */
function Pair({ id, top, bottom }: { id: number; top: Cell; bottom: Cell }) {
  return (
    <div className="relative flex-1">
      <Slot cell={top} top="top-1/4" />
      <Slot cell={bottom} top="top-3/4" />
      {/* The bracket: from the top line down to the bottom one. */}
      <div className="absolute top-1/4 right-0 bottom-1/4 border-r border-neutral-500" />
      <span
        title={`ID del partido: ${String(id)}`}
        className="absolute top-1/2 left-7 -translate-y-1/2 rounded-md bg-tertiary-500 px-1.5 font-display text-[11px] leading-5 font-bold text-neutral-950 tabular-nums"
      >
        #{id}
      </span>
    </div>
  );
}

/** Which part of the bracket to show: all of it, or its top or bottom half. */
export type BookPart = 'all' | 'top' | 'bottom';

export function BookBracket({
  draw,
  slotLabel,
  part = 'all',
}: {
  draw: KnockoutView;
  /** "1.º G3", "2.º G1"… for a first-round position whose player isn't known yet. */
  slotLabel: (position: number) => string;
  /** A half goes up to its finalist; all of it, up to the champion and the 3rd places. */
  part?: BookPart;
}) {
  const { size, rounds } = draw;
  // A bracket of 2 is only the final: always whole.
  const whole = part === 'all' || rounds.length === 1;
  const span = whole ? size : size / 2;
  const start = part === 'bottom' && !whole ? size / 2 : 0;
  // Columns of matches; after them, the one player left (champion or finalist).
  const depth = Math.log2(span);
  const matchAt = (round: number, index: number) => rounds.at(round)?.at(index);

  /** Line and result of column `column`, slot `slot` (counted inside this part). */
  const cell = (column: number, slot: number, winner = false): Cell => {
    if (column === 0) {
      const position = start + slot;
      const match = matchAt(0, Math.floor(position / 2));
      return {
        line: (
          <Line
            entrant={match?.entrants[position % 2 === 0 ? 0 : 1] ?? null}
            from={slotLabel(position + 1)}
            position={position + 1}
          />
        ),
      };
    }
    const index = start / 2 ** column + slot;
    const match = matchAt(column - 1, index);
    return {
      line: (
        <Line
          entrant={match?.advances.kind === 'pending' ? null : (match?.advances ?? null)}
          from={`Ganador #${String(matchNumber(draw, column - 1, index))}`}
          winner={winner}
        />
      ),
      note: <Result match={match} />,
    };
  };

  const third = whole ? draw.thirdPlace : null;
  const thirds =
    !whole || third
      ? []
      : (rounds.at(-2) ?? []).flatMap((match) => {
          const { advances } = match;
          if (!match.summary.finished || advances.kind !== 'player') return [];
          return match.entrants.flatMap((entrant) =>
            entrant.kind === 'player' && entrant.player.id !== advances.player.id
              ? [entrant.player]
              : [],
          );
        });

  return (
    <div className="overflow-x-auto">
      <div className="flex min-w-max gap-4 pt-6" style={{ height: (span / 2) * PAIR_HEIGHT + 24 }}>
        {Array.from({ length: depth }, (_, column) => {
          const pairs = span / 2 ** (column + 1);
          const first = start / 2 ** (column + 1);
          return (
            <div
              key={column}
              className={`relative flex flex-col pr-3 ${column === 0 ? 'w-72' : 'w-60'}`}
            >
              <p className="absolute -top-6 inset-x-0 text-center font-display text-xs font-semibold tracking-wider text-neutral-500 uppercase">
                {matchAt(column, first)?.roundName}
              </p>
              {Array.from({ length: pairs }, (_, pair) => (
                <Pair
                  key={pair}
                  id={matchNumber(draw, column, first + pair)}
                  top={cell(column, pair * 2)}
                  bottom={cell(column, pair * 2 + 1)}
                />
              ))}
            </div>
          );
        })}

        {/* Champion (and the 3rd places under it), or this half's finalist. */}
        <div className="relative w-60">
          <p className="absolute -top-6 inset-x-0 text-center font-display text-xs font-semibold tracking-wider text-neutral-500 uppercase">
            {whole ? 'Campeón' : 'Finalista'}
          </p>
          <Slot top="top-1/2" cell={cell(depth, 0, whole)} />
          {(third || thirds.length > 0) && (
            <div className="absolute inset-x-0 top-[70%] flex flex-col gap-1.5">
              <p className="font-display text-xs font-semibold tracking-wider text-neutral-500 uppercase">
                {third
                  ? `3.er puesto · #${String(matchNumber(draw, rounds.length - 1, 1))}`
                  : 'Terceros'}
              </p>
              {third ? (
                <>
                  {third.entrants.map((entrant, side) => (
                    <Line
                      key={side}
                      entrant={entrant}
                      from={`Perdedor #${String(matchNumber(draw, rounds.length - 2, side))}`}
                    />
                  ))}
                  <Result match={third} />
                </>
              ) : (
                thirds.map((player) => <Line key={player.id} entrant={player} from="" />)
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
