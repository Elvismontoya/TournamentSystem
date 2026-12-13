import {
  participantBib,
  participantDelegation,
  participantName,
  type MatchSchedule,
  type Participant,
} from '../../api/types.ts';
import { shortDayText } from '../matches/schedule.ts';
import { SHEET_FILL } from './sheetStyles.ts';

// Individual match scoresheet, like the federation's ("PLANILLA PARTIDO INDIVIDUAL"): the
// tournament on top, match number, event, stage, day, time and table; player A on the left
// and player X on the right with the umpire's marks (Serv, A, AR1, AR2, T O) per game and
// the games in the middle (crossed out beyond the best of); coaches, cards, bench and balls,
// umpires and the referee's validation. Half an A4 page: two fit on a sheet.

const cell = 'border border-black';
const fill = SHEET_FILL;
const MARKS = ['Serv', 'A', 'AR1', 'AR2', 'T O'];
/** Player X's side, as on the sheet: T O first, Serv last (next to the player). */
const MARKS_X = ['T O', 'A', 'AR1', 'AR2', 'Serv'];
const GAMES = ['1ro', '2do', '3ro', '4to', '5to', '6to', '7mo', '8vo', '9no'];

/** One side of the sheet: the player (or pair), or where they come from while unknown. */
export interface ScoreCardSide {
  player: Participant | null;
  /** Shown while the player isn't known ("1.º G3", "Ganador #5"). */
  from: string;
  /** The player's place in the group (1, 2, 3…) for a group match: on the sheet's outer edge. */
  position?: number;
}

export interface MatchScoreCardProps {
  tournament: { name: string; dates: string | null; location: string };
  /** "33": unique in the competition (group matches first, then the bracket's). */
  matchId: string;
  /** "FEMENINO MAYORES". */
  event: string;
  /** "Grupo 4 - 6ta ronda", "Cuartos de final · 2"… */
  stage: string;
  sides: [ScoreCardSide, ScoreCardSide];
  /** Best of N games: the rows after it are crossed out. */
  bestOf: number;
  /** Day, time and table, when scheduled (each box is left blank otherwise). */
  schedule?: MatchSchedule | null;
}

function PlayerBlock({
  side,
  height,
  signatureMm,
  compact,
}: {
  side: ScoreCardSide;
  height: string;
  signatureMm: number;
  compact: boolean;
}) {
  const { player } = side;
  const gap = compact ? 'mt-0.5' : 'mt-1';
  return (
    // As tall as the games (a table cell doesn't pass its height on), so the box sits at the
    // bottom.
    <div className="flex flex-col items-center px-1 pt-1 text-center" style={{ height }}>
      {/* The player: on top on the group's sheet (tight), centered in the space above the
          box on the individual one. */}
      <div
        className={`flex w-full flex-col items-center ${compact ? '' : 'flex-1 justify-center'}`}
      >
        {player ? (
          <>
            <p className="text-[11px] leading-tight font-semibold">{participantBib(player)}</p>
            {/* The league's name (not its code), cut with «…» beyond two lines, or one on the
                group's sheet (tight: every row counts to fit a group of 4 on an A4). */}
            <p
              className={`${gap} w-full text-[10px] leading-tight font-semibold break-words uppercase ${
                compact ? 'line-clamp-1' : 'line-clamp-2'
              }`}
            >
              {participantDelegation(player)}
            </p>
            <p className={`${gap} w-full text-[12px] leading-tight font-bold`}>
              {participantName(player)}
            </p>
          </>
        ) : (
          <p className="w-full text-[11px] text-neutral-600 italic">{side.from}</p>
        )}
      </div>
      {/* Box for the sets won (signature on the individual sheet): standing on the cell's
          bottom edge, sharing it. */}
      <div
        className={`mt-auto border-x border-t border-black ${compact ? 'w-[20mm]' : 'w-[26mm]'}`}
        style={{ height: `${String(signatureMm)}mm` }}
      />
    </div>
  );
}

/**
 * The outer edge of a player's side: their place in the group, as the federation's sheets
 * for singles ("Jugador A" / "Jugador X" is for team matches). Empty in the knockout.
 */
function PositionCell({ position }: { position: number | undefined }) {
  return (
    <div className="flex h-full items-center justify-center text-[15px] font-bold">{position}</div>
  );
}

/** A crossed-out game box (beyond the best of). */
function Crossed({ size }: { size: number }) {
  return (
    <span
      className="block text-center leading-none font-black text-neutral-500"
      style={{ fontSize: `${String(size)}px` }}
    >
      X
    </span>
  );
}

export interface ScoreGridProps {
  sides: [ScoreCardSide, ScoreCardSide];
  /** Best of N games: the rows after it (up to minRows) are crossed out. */
  bestOf: number;
  /** Game rows at least, as the printed form (7). */
  minRows?: number;
  /** Height of a game row, in mm. */
  rowMm: number;
  /** Height of each player's signature box, in mm. */
  signatureMm: number;
  /** Header box over player A ("Color C."); none when left out (the group's sheet). */
  headerA?: React.ReactNode;
  /** Header box over player X. */
  headerX?: React.ReactNode;
  /** The group's sheet: the player on top (not centered) and a narrower box. */
  compact?: boolean;
  /**
   * What the outer edges show instead of the place in the group (the team sheet: «A», «X o
   * Y», the doubles…).
   */
  edges?: [React.ReactNode, React.ReactNode];
}

/**
 * The players and games of a scoresheet: each player's place in the group on
 * the outer edges, each player's Nr., league, name and signature box, the umpire's marks
 * (Serv, A, AR1, AR2, T O) on each side and the games in the middle. 180mm wide: fits the
 * printable width of an A4 (190mm). Shared by the individual and the group sheets.
 */
export function ScoreGrid({
  sides,
  bestOf,
  minRows = 7,
  rowMm,
  signatureMm,
  headerA,
  headerX,
  compact = false,
  edges,
}: ScoreGridProps) {
  const rows = Math.max(minRows, Math.min(bestOf, GAMES.length));
  const games = GAMES.slice(0, rows);
  // The players' blocks span every game row.
  const blockHeight = `calc(${String(rows)} * ${String(rowMm)}mm - 1px)`;
  const crossSize = rowMm >= 6 ? 18 : 12;

  return (
    <table className="w-full table-fixed break-inside-avoid border-collapse">
      <colgroup>
        <col className="w-[7mm]" />
        <col className="w-[34mm]" />
        {MARKS.map((mark) => (
          <col key={`l-${mark}`} className={mark === 'Serv' ? 'w-[8mm]' : 'w-[6.5mm]'} />
        ))}
        <col className="w-[10mm]" />
        <col className="w-[10mm]" />
        <col className="w-[10mm]" />
        {MARKS_X.map((mark) => (
          <col key={`r-${mark}`} className={mark === 'Serv' ? 'w-[8mm]' : 'w-[6.5mm]'} />
        ))}
        <col className="w-[34mm]" />
        <col className="w-[7mm]" />
      </colgroup>
      <thead>
        <tr className="h-[5mm] text-[9px]">
          <th colSpan={2} className={`${headerA === undefined ? '' : cell} text-left font-normal`}>
            {headerA}
          </th>
          {MARKS.map((mark) => (
            <th key={`l-${mark}`} className={`${cell} ${fill} font-normal`}>
              {mark}
            </th>
          ))}
          <th colSpan={3} className={`${cell} ${fill} font-normal`}>
            Sets
          </th>
          {MARKS_X.map((mark) => (
            <th key={`r-${mark}`} className={`${cell} ${fill} font-normal`}>
              {mark}
            </th>
          ))}
          <th colSpan={2} className={`${headerX === undefined ? '' : cell} text-left font-normal`}>
            {headerX}
          </th>
        </tr>
      </thead>
      <tbody>
        {games.map((game, index) => {
          const crossed = index >= bestOf;
          return (
            <tr key={game} style={{ height: `${String(rowMm)}mm` }}>
              {index === 0 && (
                <>
                  <td rowSpan={rows} className={`${cell} ${fill}`}>
                    {edges ? edges[0] : <PositionCell position={sides[0].position} />}
                  </td>
                  <td rowSpan={rows} className={`${cell} align-top`}>
                    <PlayerBlock
                      side={sides[0]}
                      height={blockHeight}
                      signatureMm={signatureMm}
                      compact={compact}
                    />
                  </td>
                </>
              )}
              {MARKS.map((mark) =>
                // Who serves first: one box, on the first game only.
                mark === 'Serv' && index > 0 ? (
                  <td key={`l-${mark}`} />
                ) : (
                  <td key={`l-${mark}`} className={cell} />
                ),
              )}
              <td className={cell}>{crossed && <Crossed size={crossSize} />}</td>
              <td className={`${cell} text-center text-[9px] leading-none`}>{game}</td>
              <td className={cell}>{crossed && <Crossed size={crossSize} />}</td>
              {MARKS_X.map((mark) =>
                mark === 'Serv' && index > 0 ? (
                  <td key={`r-${mark}`} />
                ) : (
                  <td key={`r-${mark}`} className={cell} />
                ),
              )}
              {index === 0 && (
                <>
                  <td rowSpan={rows} className={`${cell} align-top`}>
                    <PlayerBlock
                      side={sides[1]}
                      height={blockHeight}
                      signatureMm={signatureMm}
                      compact={compact}
                    />
                  </td>
                  <td rowSpan={rows} className={`${cell} ${fill}`}>
                    {edges ? edges[1] : <PositionCell position={sides[1].position} />}
                  </td>
                </>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/**
 * The top of a scoresheet: the tournament, then «PLANILLA PARTIDO INDIVIDUAL» with the match
 * number, event, stage, day, time and table. Shared by the individual and the group sheets.
 */
export function SheetHeading({
  tournament,
  matchId,
  idLabel = 'Match ID:',
  event,
  stage,
  schedule = null,
}: Pick<MatchScoreCardProps, 'tournament' | 'matchId' | 'event' | 'stage' | 'schedule'> & {
  /** «Match ID:» on the individual sheet, «Partido:» on the group's (as the federation's). */
  idLabel?: string;
}) {
  return (
    <>
      {/* The tournament. */}
      <div className="border-2 border-black px-2 py-1 text-center">
        <p className="text-[13px] font-bold uppercase">{tournament.name}</p>
        <p className="text-[9px] uppercase">
          {[tournament.dates, tournament.location].filter(Boolean).join(' - ')}
        </p>
      </div>

      {/* Match, event, stage, day, time and table. */}
      <table className="w-full border-collapse border-2 border-black">
        <tbody>
          <tr>
            <td
              colSpan={4}
              className={`${cell} ${fill} py-0.5 text-center text-[15px] font-bold tracking-wide`}
            >
              PLANILLA PARTIDO INDIVIDUAL
            </td>
            <td className={`${cell} ${fill} w-[20mm] px-1 text-[11px] font-semibold`}>{idLabel}</td>
            <td colSpan={2} className={`${cell} text-center text-[15px] font-bold`}>
              {matchId}
            </td>
          </tr>
          <tr>
            <td className={`${cell} ${fill} w-[16mm] px-1 text-[11px] font-semibold`}>Evento:</td>
            <td className={`${cell} px-1 text-center text-[11px] font-semibold uppercase`}>
              {event}
            </td>
            <td className={`${cell} ${fill} w-[14mm] px-1 text-[11px] font-semibold`}>Etapa:</td>
            <td className={`${cell} px-1 text-center text-[11px] font-semibold`}>{stage}</td>
            {/* Filled in when scheduled; otherwise blank, to write by hand. */}
            <td className={`${cell} px-1 text-[9px] text-neutral-500`}>
              Día{' '}
              {schedule?.date && (
                <span className="text-[11px] font-semibold text-black">
                  {shortDayText(schedule.date)}
                </span>
              )}
            </td>
            <td className={`${cell} w-[18mm] px-1 text-[9px] text-neutral-500`}>
              Hora{' '}
              {schedule?.time && (
                <span className="text-[11px] font-semibold text-black">{schedule.time}</span>
              )}
            </td>
            <td className={`${cell} ${fill} w-[18mm] px-1 text-[11px] font-semibold`}>
              Mesa{' '}
              {schedule?.table !== null && schedule?.table !== undefined && (
                <span className="font-bold">{schedule.table}</span>
              )}
            </td>
          </tr>
        </tbody>
      </table>
    </>
  );
}

export function MatchScoreCard({
  tournament,
  matchId,
  event,
  stage,
  sides,
  bestOf,
  schedule = null,
}: MatchScoreCardProps) {
  return (
    <div className="flex h-[132mm] flex-col gap-[2mm] text-[10px] leading-tight text-black">
      <SheetHeading
        tournament={tournament}
        matchId={matchId}
        event={event}
        stage={stage}
        schedule={schedule}
      />

      {/* Players and games. */}
      <ScoreGrid
        sides={sides}
        bestOf={bestOf}
        rowMm={8}
        signatureMm={13}
        headerA={<span className="px-1">Color C.</span>}
        headerX={<span className="px-1">Color C.</span>}
      />

      {/* Coaches. */}
      <div className="flex gap-[6mm]">
        {['Entrenador de A', 'Entrenador de X'].map((label) => (
          <div key={label} className={`${cell} flex h-[6mm] flex-1`}>
            <span
              className={`flex w-[34mm] items-center border-r border-black px-2 text-[10px] font-semibold ${fill}`}
            >
              {label}
            </span>
          </div>
        ))}
      </div>

      {/* Cards, bench and balls. */}
      <div className="flex h-[6mm] text-[9px]">
        {[
          'CR',
          'AP',
          '',
          'DP',
          '',
          'Banca',
          'D',
          'I',
          'SI',
          'NO',
          'Bolas',
          'SI',
          'NO',
          'CR',
          'AP',
          '',
          'DP',
          '',
          'Banca',
          'D',
          'I',
        ].map((label, index) => (
          <span
            key={index}
            className={`flex flex-1 items-center justify-center border-y border-l border-black last:border-r ${
              label === '' ? '' : fill
            } ${label === 'Banca' || label === 'Bolas' ? 'font-bold' : ''}`}
          >
            {label}
          </span>
        ))}
      </div>

      {/* Umpires, report and referee. */}
      <div className="flex gap-[6mm]">
        <table className="flex-1 border-collapse text-[10px]">
          <tbody>
            {['Árbitro 1:', 'Árbitro 2:'].map((label) => (
              <tr key={label} className="h-[6mm]">
                <td className={`${cell} ${fill} w-[30mm] px-2 font-semibold`}>{label}</td>
                <td className={cell} />
              </tr>
            ))}
          </tbody>
        </table>
        <table className="flex-1 border-collapse text-[10px]">
          <tbody>
            <tr className="h-[6mm]">
              <td colSpan={2} className={`${cell} ${fill} px-2 text-center`}>
                Si hay reporte atrás marque la casilla:
              </td>
              <td className={`${cell} w-[8mm]`} />
            </tr>
            <tr className="h-[6mm]">
              <td className={`${cell} ${fill} w-[34mm] px-2 font-semibold`}>Validación Referee</td>
              <td colSpan={2} className={cell} />
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
