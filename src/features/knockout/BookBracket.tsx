import { useEffect, useRef, useState, type ReactNode } from 'react';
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
import {
  transitionName,
  viewTransitionsOn,
  withViewTransition,
} from '../navigation/viewTransition.ts';
import { delegationCodeOf } from '../participants/delegations.ts';
import { matchNumber } from '../print/printing.ts';
import { knockoutResultText } from '../print/report.ts';
import { useSeenChanges } from '../tournament/seenStandings.ts';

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
  name,
}: {
  entrant: Entrant | Participant | null;
  /** Shown while the player isn't known ("1.º G3", "Ganador #5"). */
  from: string;
  /** Bracket position (first column only). */
  position?: number;
  /** Highlights the champion. */
  winner?: boolean;
  /** view-transition-name of a player travelling to their new line (see BookBracket). */
  name?: string;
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
        style={name ? { viewTransitionName: name } : undefined}
        className={`bracket-traveler flex h-7 min-w-0 flex-1 items-center gap-1.5 border-b px-1.5 text-sm ${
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

/**
 * One match of a column: its two lines joined by the bracket, with its match ID. Once decided,
 * the winner's path is lit: the half of the bracket from their line to the middle, and a stub
 * on to their line in the next column. `drawing` draws it (the winner just arrived there).
 */
function Pair({
  id,
  top,
  bottom,
  won,
  drawing,
}: {
  id: number;
  top: Cell;
  bottom: Cell;
  won: 'top' | 'bottom' | null;
  drawing: boolean;
}) {
  return (
    <div className="relative flex-1">
      <Slot cell={top} top="top-1/4" />
      <Slot cell={bottom} top="top-3/4" />
      {/* The bracket: from the top line down to the bottom one. */}
      <div className="absolute top-1/4 right-0 bottom-1/4 border-r border-neutral-500" />
      {/* The winner's path: 2px, centred on the 1px bracket, with a faint glow. */}
      {won && (
        <>
          <div
            aria-hidden="true"
            className={`bracket-path absolute right-[-0.5px] h-1/4 border-r-2 ${
              won === 'top' ? 'top-1/4 origin-top' : 'top-1/2 origin-bottom'
            } ${drawing ? 'bracket-draw-down' : ''}`}
          />
          {/* Across the gap to the next column (its pr-3 and the gap-4: 1.75rem). */}
          <div
            aria-hidden="true"
            className={`bracket-path absolute top-[calc(50%-1px)] -right-7 w-7 origin-left border-t-2 ${
              drawing ? 'bracket-draw-across' : ''
            }`}
          />
        </>
      )}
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

/** A match's key among the bracket's: "round-index". */
const matchKey = (round: number, index: number) => `${String(round)}-${String(index)}`;

/** The id of the player an entrant is (null for a bye or a pending one). */
const playerId = (entrant: Entrant | undefined) =>
  entrant?.kind === 'player' ? entrant.player.id : null;

/**
 * Winners who moved on since the bracket was last seen travel to their new line: first the
 * bracket shows them where they were (their new lines still waiting), then, once the bracket
 * is in view and the section has faded in, a view transition moves each name to its new line
 * while its path is drawn.
 * Who won twice since then travels straight to the furthest line.
 */
type TravelPhase = 'hold' | 'travel' | 'done';

/** Time the bracket waits before the winners travel: the section's fade (200 ms) is over. */
const TRAVEL_DELAY_MS = 250;

/** Visibility steps the observer reports (every 10 %), to notice the bracket coming in. */
const VIEW_STEPS = Array.from({ length: 11 }, (_, step) => step / 10);

/**
 * The bracket is in view: half of it on screen, or (a bracket taller than the screen) filling
 * half the screen.
 */
function inView(entry: IntersectionObserverEntry): boolean {
  const shown = entry.intersectionRect.height;
  return shown >= Math.min(entry.boundingClientRect.height, window.innerHeight) * 0.5;
}

export function BookBracket({
  draw,
  slotLabel,
  part = 'all',
  seenKey,
}: {
  draw: KnockoutView;
  /** "1.º G3", "2.º G1"… for a first-round position whose player isn't known yet. */
  slotLabel: (position: number) => string;
  /** A half goes up to its finalist; all of it, up to the champion and the 3rd places. */
  part?: BookPart;
  /** Names the bracket for what was last seen of it (see seenStandings). */
  seenKey?: string;
}) {
  const { size, rounds } = draw;
  // A bracket of 2 is only the final: always whole.
  const whole = part === 'all' || rounds.length === 1;
  const span = whole ? size : size / 2;
  const start = part === 'bottom' && !whole ? size / 2 : 0;
  // Columns of matches; after them, the one player left (champion or finalist).
  const depth = Math.log2(span);
  const matchAt = (round: number, index: number) => rounds.at(round)?.at(index);

  // Each match is a row of what was last seen, with its winner as its place.
  const changes = useSeenChanges(
    seenKey ?? null,
    rounds.flat().map((match, line) => ({
      id: matchKey(match.round, match.index),
      place: playerId(match.advances),
      line,
    })),
  );
  // The matches with a new winner, and each of those winners' trip (from the column where
  // they were to the furthest one they reached).
  const moved = viewTransitionsOn() ? changes.changed : new Set<string>();
  const trips = new Map<string, { from: number; to: number }>();
  for (const match of rounds.flat()) {
    const id = playerId(match.advances);
    if (id === null || !moved.has(matchKey(match.round, match.index))) continue;
    const trip = trips.get(id);
    trips.set(id, {
      from: Math.min(trip?.from ?? match.round, match.round),
      to: Math.max(trip?.to ?? match.round + 1, match.round + 1),
    });
  }
  const [stage, setStage] = useState<{ round: number; phase: TravelPhase } | null>(null);
  const phase: TravelPhase =
    trips.size === 0 ? 'done' : stage?.round === changes.round ? stage.phase : 'hold';
  const changesRound = changes.round;
  // The bracket is often below the fold (under the champion and the qualifiers): the winners
  // wait until it is in view, then travel.
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = frame.current;
    if (phase !== 'hold' || !element) return;
    let timer: number | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (timer !== undefined || !entries.some(inView)) return;
        observer.disconnect();
        timer = window.setTimeout(() => {
          void withViewTransition(() => {
            setStage({ round: changesRound, phase: 'travel' });
          }).then(() => {
            setStage({ round: changesRound, phase: 'done' });
          });
        }, TRAVEL_DELAY_MS);
      },
      { threshold: VIEW_STEPS },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [phase, changesRound]);
  /** A new winner still shown where they were (their new line waits). */
  const held = (round: number, index: number) =>
    phase === 'hold' && moved.has(matchKey(round, index));
  /** The view-transition-name of the player on a line of `column`, if they travel from or to it. */
  const nameOn = (column: number, id: string | null) => {
    const trip = id === null ? undefined : trips.get(id);
    if (!trip || id === null) return undefined;
    const end = phase === 'hold' ? trip.from : phase === 'travel' ? trip.to : -1;
    return end === column ? transitionName('bracket-player', id) : undefined;
  };

  /** Line and result of column `column`, slot `slot` (counted inside this part). */
  const cell = (column: number, slot: number, winner = false): Cell => {
    if (column === 0) {
      const position = start + slot;
      const match = matchAt(0, Math.floor(position / 2));
      const entrant = match?.entrants[position % 2 === 0 ? 0 : 1];
      return {
        line: (
          <Line
            entrant={entrant ?? null}
            from={slotLabel(position + 1)}
            position={position + 1}
            name={nameOn(0, playerId(entrant))}
          />
        ),
      };
    }
    const index = start / 2 ** column + slot;
    const match = matchAt(column - 1, index);
    const waiting = held(column - 1, index);
    return {
      line: (
        <Line
          entrant={waiting || match?.advances.kind === 'pending' ? null : (match?.advances ?? null)}
          from={`Ganador #${String(matchNumber(draw, column - 1, index))}`}
          winner={winner}
          name={waiting ? undefined : nameOn(column, playerId(match?.advances))}
        />
      ),
      note: waiting ? undefined : <Result match={match} />,
    };
  };

  /** Which line of a match won (its path is lit), and whether its path is being drawn. */
  const path = (column: number, index: number) => {
    const match = matchAt(column, index);
    const winner = playerId(match?.advances);
    if (!match || winner === null || held(column, index)) return { won: null, drawing: false };
    return {
      won: playerId(match.entrants[0]) === winner ? ('top' as const) : ('bottom' as const),
      drawing: phase === 'travel' && moved.has(matchKey(column, index)),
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
    <div ref={frame} className="overflow-x-auto">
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
                  {...path(column, first + pair)}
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
