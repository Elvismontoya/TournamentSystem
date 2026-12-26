import type { ReactNode } from 'react';
import { useOutletContext, useParams } from 'react-router-dom';
import {
  participantBib,
  participantDelegation,
  participantName,
  type Entrant,
  type KnockoutMatchView,
  type KnockoutView,
  type Participant,
  type TournamentView,
} from '../../api/types.ts';
import { entrantSource, matchNumber } from '../../features/print/printing.ts';
import { shortDayText } from '../../features/matches/schedule.ts';
import { knockoutResultText } from '../../features/print/report.ts';
import { SHEET_FILL } from '../../features/print/sheetStyles.ts';
import type { Tournament } from '../../features/tournament/useTournament.ts';
import { Sheet } from './PrintLayout.tsx';

// The bracket on paper, laid out like the federation's books: numbered positions on the
// left, each player on a line (Nr., name, league), the match number in a yellow box with
// room for day, time and table, and each winner moving to the next column with the result
// under the name, up to the champion. A bracket of up to 16 fits on one sheet; a bigger one
// is split in two halves ("parte alta" and "parte baja"), each up to its finalist, and a
// third sheet with the final, the champion and the 3rd place. `drawOnly` (the public portal):
// only the draw, as it came out: the first round's lines (and who goes on by a bye), no
// results, winners, schedules or champion.

/** Biggest bracket printed whole on a single sheet (8 first-round matches). */
const ONE_SHEET_MAX = 16;

type Part = 'alta' | 'baja' | 'completa' | 'final';

/** Line colors by division, as in the federation's books (women pink, men light blue). */
function toneOf(category: string): string {
  if (/femenino/i.test(category)) return 'bg-[#f2dcdb]';
  if (/masculino/i.test(category)) return 'bg-[#d6f3f6]';
  return 'bg-neutral-100';
}

/** Height of a player's line, in mm. */
const ROW_MM = 4.2;
/** In the first column of a half of 64 (32 lines on a sheet): tighter, to fit inside. */
const DENSE_ROW_MM = 2.8;

/**
 * A player (or where they come from) on a line: sitting on it or, the top one of a match
 * (`lineAbove`), hanging under it, so both players of a match are inside its bracket.
 */
function PlayerLine({
  entrant,
  from,
  tone,
  position,
  lineAbove = false,
  rowMm = ROW_MM,
}: {
  entrant: Entrant | Participant | null;
  /** Shown while the player isn't known ("1.º G3", "Ganador P5"). */
  from: string;
  tone: string;
  /** Bracket position (first column only). */
  position?: number;
  lineAbove?: boolean;
  rowMm?: number;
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
    <div className={`flex ${lineAbove ? 'items-start' : 'items-end'}`}>
      {position !== undefined && (
        <span className="w-[5mm] shrink-0 pr-1 text-right text-[8px] leading-none font-bold text-blue-700">
          {position}
        </span>
      )}
      <div
        style={{ height: `${String(rowMm)}mm` }}
        className={`flex min-w-0 flex-1 items-center gap-1 border-black px-1 text-[8px] leading-none ${
          lineAbove ? 'border-t' : 'border-b'
        } ${player ? tone : ''}`}
      >
        {player ? (
          <>
            <span className="shrink-0 font-bold">{participantBib(player)}</span>
            <span className="min-w-0 flex-1 truncate font-semibold">{participantName(player)}</span>
            {/* The league's name (not its code): the player's name keeps the room first. */}
            <span className="max-w-[45%] min-w-0 truncate text-[6.5px] font-bold uppercase">
              {participantDelegation(player)}
            </span>
          </>
        ) : (
          <span className="truncate text-neutral-600 italic">{bye ? 'X BYE' : from}</span>
        )}
      </div>
    </div>
  );
}

/** Result under a winner's line ("3 - 1 (-7, 8, 8, 6)"), in yellow like the books. */
function ResultNote({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <p className={`mt-px inline-block ${SHEET_FILL} px-1 text-[7px] leading-tight font-semibold`}>
      {text}
    </p>
  );
}

/** The sheet's title (category, part) and tournament, on the forms' yellow. */
function TitleBand({ title, name }: { title: string; name: string }) {
  return (
    <div className={`border-2 border-black ${SHEET_FILL} py-1 text-center`}>
      <h1 className="text-base font-bold uppercase">{title}</h1>
      <p className="text-[10px]">{name}</p>
    </div>
  );
}

/** A column's (round's) name over it, in a yellow box. */
function ColumnName({ children }: { children: ReactNode }) {
  return (
    <p
      className={`mb-1 border border-black ${SHEET_FILL} py-0.5 text-center text-[8px] font-semibold uppercase`}
    >
      {children}
    </p>
  );
}

/** «Campeón:», «Tercer puesto:»… on yellow. */
function PlaceLabel({ children, size = 'text-[9px]' }: { children: ReactNode; size?: string }) {
  return (
    <p className={`mb-1 inline-block ${SHEET_FILL} px-1 ${size} font-black uppercase`}>
      {children}
    </p>
  );
}

/**
 * "05/12 · 08:20 · M3" from a match's schedule, its blanks to fill in by hand (as short as a
 * filled one, so it fits the narrow columns), or nothing for a bye (it isn't played).
 */
function scheduleNote(match: KnockoutMatchView | null | undefined): string {
  if (match?.entrants.some((entrant) => entrant.kind === 'bye')) return '';
  const schedule = match?.schedule;
  return [
    schedule?.date ? shortDayText(schedule.date) : '__/__',
    schedule?.time ?? '__:__',
    `M${schedule?.table == null ? '__' : String(schedule.table)}`,
  ].join(' · ');
}

/** Who the draw itself sent on from a match: only a player against a bye (nobody plays it). */
function byeAdvance(match: KnockoutMatchView | null | undefined): Entrant | null {
  if (!match?.entrants.some((entrant) => entrant.kind === 'bye')) return null;
  return match.advances.kind === 'player' ? match.advances : null;
}

/**
 * One match of a column: its two lines joined by the bracket, both players inside it (the
 * top one under its line, `top` drawn with lineAbove; the bottom one on its line), and its
 * number with its day, time and table in the middle, between them. `rowMm` is the players'
 * line height (tighter in a half of 64: 16 matches on a sheet).
 */
function MatchPair({
  number,
  match,
  top,
  bottom,
  rowMm = ROW_MM,
  drawOnly = false,
}: {
  number: number;
  match: KnockoutMatchView | null | undefined;
  top: ReactNode;
  bottom: ReactNode;
  rowMm?: number;
  /** Only the draw: no day, time or table. */
  drawOnly?: boolean;
}) {
  const dense = rowMm < ROW_MM;
  return (
    <div className="relative flex-1">
      <div className="absolute inset-x-0 top-1/4">{top}</div>
      <div
        className="absolute inset-x-0 top-3/4"
        style={{ transform: `translateY(-${String(rowMm)}mm)` }}
      >
        {bottom}
      </div>
      {/* The bracket: from the top line down to the bottom one. */}
      <div className="absolute top-1/4 right-0 bottom-1/4 border-r border-black" />
      {/* In the middle, between the two players. */}
      <div className="absolute top-1/2 left-[5mm] flex -translate-y-1/2 items-center gap-1 leading-none">
        <span
          className={`bg-[#ffc000] px-1 leading-[1.15] font-bold ${dense ? 'text-[6.5px]' : 'text-[7.5px]'}`}
        >
          {number}
        </span>
        {!drawOnly && (
          <span className="text-[6px] whitespace-nowrap text-red-600">{scheduleNote(match)}</span>
        )}
      </div>
    </div>
  );
}

/** Sheets of a bracket: a part, or the whole (one sheet up to 16, else both halves). */
export function BracketSheets({
  view,
  knockout,
  half = 'completa',
  drawOnly = false,
}: {
  view: Pick<TournamentView, 'name' | 'category'>;
  knockout: KnockoutView;
  half?: string;
  /** Only the draw, as it came out (the public portal). */
  drawOnly?: boolean;
}) {
  const split = knockout.size > ONE_SHEET_MAX;
  const parts: Part[] =
    half === 'alta'
      ? ['alta']
      : half === 'baja'
        ? ['baja']
        : half === 'final' && split
          ? ['final']
          : split
            ? ['alta', 'baja', 'final']
            : ['completa'];
  return (
    <>
      {parts.map((part) =>
        part === 'final' ? (
          <FinalSheet key={part} view={view} knockout={knockout} drawOnly={drawOnly} />
        ) : (
          <BracketSheet
            key={part}
            view={view}
            knockout={knockout}
            part={part}
            drawOnly={drawOnly}
          />
        ),
      )}
    </>
  );
}

/**
 * The final of a bracket printed in halves (each half ends on its finalist): the two
 * finalists, the final with its number, schedule and result, the champion, and the 3rd place.
 */
function FinalSheet({
  view,
  knockout,
  drawOnly,
}: {
  view: Pick<TournamentView, 'name' | 'category'>;
  knockout: KnockoutView;
  drawOnly: boolean;
}) {
  const tone = toneOf(view.category);
  const rounds = knockout.rounds.length;
  const final = knockout.rounds.at(-1)?.at(0);
  const champion = !drawOnly && final?.advances.kind === 'player' ? final.advances : null;
  const third = knockout.thirdPlace;
  const thirds = third || drawOnly ? [] : sharedThirds(knockout);
  // Only the draw: the finalists (and the 3rd place's) come from matches not played yet.
  const played = (entrant: Entrant | undefined) => (drawOnly ? null : (entrant ?? null));
  return (
    <Sheet>
      <TitleBand
        title={`${view.category} · final${drawOnly ? ' · sorteo' : ''}`}
        name={view.name}
      />

      <div className="mx-auto mt-[30mm] flex w-[170mm] items-center gap-[6mm]">
        <div className="flex-[1.3]">
          <ColumnName>Final</ColumnName>
          <div className="relative flex h-[40mm] flex-col">
            <MatchPair
              number={matchNumber(knockout, rounds - 1, 0)}
              match={final}
              drawOnly={drawOnly}
              top={
                <PlayerLine
                  entrant={played(final?.entrants[0])}
                  from={entrantSource(knockout, rounds - 1, 0, 0)}
                  tone={tone}
                  lineAbove
                />
              }
              bottom={
                <PlayerLine
                  entrant={played(final?.entrants[1])}
                  from={entrantSource(knockout, rounds - 1, 0, 1)}
                  tone={tone}
                />
              }
            />
          </div>
        </div>
        <div className="flex-1">
          <PlaceLabel size="text-[11px]">Campeón:</PlaceLabel>
          <PlayerLine
            entrant={champion}
            from={`Ganador P${String(matchNumber(knockout, rounds - 1, 0))}`}
            tone={tone}
          />
          {final && !drawOnly && <ResultNote text={knockoutResultText(final)} />}
        </div>
      </div>

      {(third || thirds.length > 0) && (
        <div className="mx-auto mt-[20mm] w-[170mm]">
          <PlaceLabel>{third ? 'Tercer puesto:' : 'Terceros:'}</PlaceLabel>
          {third ? (
            <div className="relative flex h-[28mm] w-[95mm] flex-col">
              <MatchPair
                number={matchNumber(knockout, rounds - 1, 1)}
                match={third}
                drawOnly={drawOnly}
                top={
                  <PlayerLine
                    entrant={played(third.entrants[0])}
                    from={entrantSource(knockout, rounds - 1, 1, 0)}
                    tone={tone}
                    lineAbove
                  />
                }
                bottom={
                  <PlayerLine
                    entrant={played(third.entrants[1])}
                    from={entrantSource(knockout, rounds - 1, 1, 1)}
                    tone={tone}
                  />
                }
              />
              {!drawOnly && (
                <div className="absolute top-full left-0">
                  <ResultNote text={knockoutResultText(third)} />
                </div>
              )}
            </div>
          ) : (
            <div className="flex w-[95mm] flex-col gap-1">
              {thirds.map((player) => (
                <PlayerLine key={player.id} entrant={player} from="" tone={tone} />
              ))}
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}

/**
 * llaves/alta or llaves/baja print that half; llaves/completa prints the whole bracket on
 * one sheet when it fits (up to 16) or both halves, one per page.
 */
export function BracketHalfPage() {
  const { view } = useOutletContext<Tournament>();
  const { half = 'completa' } = useParams();
  const { knockout } = view;
  if (!knockout) return <p className="py-24 text-center">Todavía no hay llaves sorteadas.</p>;
  return <BracketSheets view={view} knockout={knockout} half={half} />;
}

/** Semifinal losers, when they share 3rd place (no match for 3rd place). */
function sharedThirds(knockout: KnockoutView): Participant[] {
  const semifinals = knockout.rounds.at(-2) ?? [];
  return semifinals.flatMap((match) => {
    const { advances } = match;
    if (!match.summary.finished || advances.kind !== 'player') return [];
    return match.entrants.flatMap((entrant) =>
      entrant.kind === 'player' && entrant.player.id !== advances.player.id ? [entrant.player] : [],
    );
  });
}

function BracketSheet({
  view,
  knockout,
  part,
  drawOnly,
}: {
  view: Pick<TournamentView, 'name' | 'category'>;
  knockout: KnockoutView;
  part: Part;
  drawOnly: boolean;
}) {
  const tone = toneOf(view.category);
  const rounds = knockout.rounds.length;
  // A bracket of 2 is only the final: always whole.
  const whole = part === 'completa' || rounds === 1;
  const span = whole ? knockout.size : knockout.size / 2;
  const start = part === 'baja' && !whole ? knockout.size / 2 : 0;
  // Columns: the first-round lines, then the winners of each round (up to one player).
  const depth = Math.log2(span);
  const matchAt = (round: number, index: number): KnockoutMatchView | undefined =>
    knockout.rounds[round]?.[index];

  // A half of 64 has 32 lines on the sheet: the first column's are tighter to fit inside.
  const firstRowMm = span >= 32 ? DENSE_ROW_MM : ROW_MM;

  /**
   * Line in column `column`, slot `slot` (relative to this part); the top one of a match hangs
   * under its line (`lineAbove`).
   */
  const line = (
    column: number,
    slot: number,
    lineAbove = false,
  ): { node: ReactNode; note: ReactNode } => {
    if (column === 0) {
      const position = start + slot;
      const match = matchAt(0, Math.floor(position / 2));
      const side = position % 2 === 0 ? 0 : 1;
      return {
        node: (
          <PlayerLine
            entrant={match?.entrants[side] ?? null}
            from={entrantSource(knockout, 0, Math.floor(position / 2), side)}
            tone={tone}
            position={position + 1}
            lineAbove={lineAbove}
            rowMm={firstRowMm}
          />
        ),
        note: null,
      };
    }
    const index = start / 2 ** column + slot;
    const match = matchAt(column - 1, index);
    const number = matchNumber(knockout, column - 1, index);
    // Only the draw: who goes on by a bye, in the second column (later ones are played).
    const advanced = drawOnly
      ? column === 1
        ? byeAdvance(match)
        : null
      : match?.advances.kind === 'pending'
        ? null
        : (match?.advances ?? null);
    return {
      node: (
        <PlayerLine
          entrant={advanced}
          from={`Ganador P${String(number)}`}
          tone={tone}
          lineAbove={lineAbove}
        />
      ),
      note: match && !drawOnly ? <ResultNote text={knockoutResultText(match)} /> : null,
    };
  };

  const columns = Array.from({ length: depth }, (_, column) => {
    const pairs = span / 2 ** (column + 1);
    const first = start / 2 ** (column + 1);
    return { column, pairs, first, name: matchAt(column, first)?.roundName ?? '' };
  });
  const last = line(depth, 0);
  const thirds = whole && !knockout.thirdPlace && !drawOnly ? sharedThirds(knockout) : [];
  const third = whole ? knockout.thirdPlace : null;

  return (
    <Sheet>
      <TitleBand
        title={`${view.category}${whole ? '' : ` · parte ${part}`}${drawOnly ? ' · sorteo' : ''}`}
        name={view.name}
      />

      <div className={`mt-3 flex ${third || thirds.length > 0 ? 'h-[218mm]' : 'h-[245mm]'}`}>
        {columns.map(({ column, pairs, first, name }) => (
          <div
            key={column}
            className={`flex min-w-0 flex-col pr-[2mm] ${column === 0 ? 'flex-[1.35]' : 'flex-1'}`}
          >
            <ColumnName>{name}</ColumnName>
            <div className="flex flex-1 flex-col">
              {Array.from({ length: pairs }, (_, pair) => {
                const top = line(column, pair * 2, true);
                const bottom = line(column, pair * 2 + 1);
                return (
                  <MatchPair
                    key={pair}
                    number={matchNumber(knockout, column, first + pair)}
                    match={matchAt(column, first + pair)}
                    rowMm={column === 0 ? firstRowMm : ROW_MM}
                    drawOnly={drawOnly}
                    top={
                      <>
                        {top.node}
                        {top.note}
                      </>
                    }
                    bottom={
                      <>
                        {bottom.node}
                        {bottom.note}
                      </>
                    }
                  />
                );
              })}
            </div>
          </div>
        ))}

        {/* The champion (whole bracket) or this half's finalist. */}
        <div className="flex min-w-0 flex-1 flex-col">
          <ColumnName>{whole ? 'Campeón' : 'Finalista'}</ColumnName>
          <div className="relative flex-1">
            <div className="absolute inset-x-0 top-1/2 -translate-y-[4.2mm]">
              <PlaceLabel>{whole ? 'Campeón:' : 'Finalista:'}</PlaceLabel>
              {last.node}
              {last.note}
            </div>
          </div>
        </div>
      </div>

      {(third || thirds.length > 0) && (
        <div className="mt-2 ml-auto w-[70mm]">
          <PlaceLabel>{third ? 'Tercer puesto:' : 'Terceros:'}</PlaceLabel>
          {third ? (
            <div className="relative flex h-[23mm] flex-col">
              <MatchPair
                number={matchNumber(knockout, rounds - 1, 1)}
                match={third}
                drawOnly={drawOnly}
                top={
                  <PlayerLine
                    entrant={drawOnly ? null : third.entrants[0]}
                    from={entrantSource(knockout, rounds - 1, 1, 0)}
                    tone={tone}
                    lineAbove
                  />
                }
                bottom={
                  <PlayerLine
                    entrant={drawOnly ? null : third.entrants[1]}
                    from={entrantSource(knockout, rounds - 1, 1, 1)}
                    tone={tone}
                  />
                }
              />
              {!drawOnly && (
                <div className="absolute top-full left-0">
                  <ResultNote text={knockoutResultText(third)} />
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              {thirds.map((player) => (
                <PlayerLine key={player.id} entrant={player} from="" tone={tone} />
              ))}
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}
