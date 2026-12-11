import {
  isTeam,
  teamSize,
  TEAM_SYSTEM_NAME,
  type EncounterGameView,
  type EncounterView,
  type MatchSchedule,
  type Player,
  type Team,
} from '../../api/types.ts';
import { shortDayText } from '../matches/schedule.ts';
import { ScoreGrid, type ScoreCardSide } from './MatchScoreCard.tsx';
import { SHEET_FILL } from './sheetStyles.ts';

// The two printed sheets of an encounter between two teams (Equipos), as the federation's:
// - «Planilla inscripción equipos»: two halves to cut along the dashed line, one for each
//   team's captain (A B C on top, X Y Z below): both teams' eligible players, the boxes where
//   the captain writes the lineup, the order of the matches and (below) the umpires.
// - «Planilla encuentro equipos»: the five matches, each with the umpire's marks of both sides
//   (Serv, A, AR1, AR2, T O) and its games in the middle, the result and the signatures. Only
//   the players fixed by the lineup are printed (A–X, B–Y, and Z, C in matches 4 and 5); the
//   doubles and «A o B» / «X o Y» are written by the umpire and entered later in the app.
// One A4 page each.

const cell = 'border border-black';
/** The yellow of the federation's forms (printed as is). */
const fill = SHEET_FILL;
const LETTERS: [readonly string[], readonly string[]] = [
  ['A', 'B', 'C'],
  ['X', 'Y', 'Z'],
];
/** How the form names each side: «Equipo AB», «Equipo XY». */
const SIDE_CODE = ['AB', 'XY'] as const;

/** What both sheets show of one encounter. */
export interface EncounterSheetData {
  /** "33": the Match ID (unique in the competition). */
  matchId: string;
  /** "EQUIPOS FEMENINO SUB 15". */
  event: string;
  /** "Grupo 2 - 1ra ronda (1-3)", "Semifinal · 1"… */
  stage: string;
  /** Each side's team, or where it comes from while unknown. */
  sides: [ScoreCardSide, ScoreCardSide];
  /** Best of N games in each match. */
  bestOf: number;
  schedule?: MatchSchedule | null;
  encounter: EncounterView;
}

interface SheetProps extends EncounterSheetData {
  tournament: { name: string; dates: string | null; location: string };
}

const teamOf = (side: ScoreCardSide): Team | null =>
  side.player && isTeam(side.player) ? side.player : null;

/** The team's name, or where it comes from while unknown. */
const teamName = (side: ScoreCardSide) => teamOf(side)?.name ?? side.from;

/** A labelled box to write on (name, signature), the label on its left or right. */
function WriteLine({
  label,
  className = '',
  labelRight = false,
}: {
  label: string;
  className?: string;
  labelRight?: boolean;
}) {
  const labelCell = (
    <span
      className={`flex shrink-0 items-center px-2 text-[9px] font-semibold ${fill} ${
        labelRight ? 'border-l' : 'border-r'
      } border-black`}
    >
      {label}
    </span>
  );
  return (
    <div className={`${cell} flex h-[7mm] ${className}`}>
      {!labelRight && labelCell}
      <span className="flex-1" />
      {labelRight && labelCell}
    </div>
  );
}

/* ---------- Planilla inscripción equipos ---------- */

/** Title, encounter, event, stage, day, time and table of the lineup sheet. */
function LineupHeader({ data }: { data: SheetProps }) {
  const schedule = data.schedule ?? null;
  return (
    <table className="w-full border-collapse border-2 border-black text-[10px]">
      <tbody>
        <tr className="h-[7mm]">
          <td colSpan={5} className={`${cell} ${fill} text-center text-[14px] font-bold`}>
            PLANILLA INSCRIPCIÓN EQUIPOS
          </td>
          <td className={`${cell} ${fill} px-1 font-semibold`}>Encuentro:</td>
          <td className={`${cell} text-center text-[15px] font-bold`}>{data.matchId}</td>
        </tr>
        <tr className="h-[6mm]">
          <td className={`${cell} ${fill} w-[15mm] px-1 font-semibold`}>Evento:</td>
          <td className={`${cell} px-1 text-center font-semibold uppercase`}>{data.event}</td>
          <td className={`${cell} ${fill} w-[13mm] px-1 font-semibold`}>Etapa:</td>
          <td className={`${cell} px-1 text-center font-semibold`}>{data.stage}</td>
          <td className={`${cell} w-[20mm] text-center font-semibold`}>
            {schedule?.date ? shortDayText(schedule.date) : ''}
          </td>
          <td className={`${cell} w-[20mm] text-center font-semibold`}>{schedule?.time ?? ''}</td>
          <td className={`${cell} ${fill} w-[20mm] px-1 font-semibold`}>
            Mesa {schedule?.table ?? ''}
          </td>
        </tr>
      </tbody>
    </table>
  );
}

/** One team's eligible players (up to 4, with their Nr.). */
function EligiblePlayers({ side }: { side: ScoreCardSide }) {
  const team = teamOf(side);
  // Up to 4 players a team: always 4 rows, to write a late one by hand.
  const rows: (Player | null)[] = Array.from(
    { length: 4 },
    (_, index) => team?.members.at(index) ?? null,
  );
  return (
    <table className="flex-1 border-collapse self-start text-[10px]">
      <thead>
        <tr className="h-[6mm]">
          <th colSpan={2} className={`${cell} ${fill} px-1 text-[12px] font-bold uppercase`}>
            {teamName(side)}
          </th>
        </tr>
        <tr className="h-[5mm]">
          <th colSpan={2} className={`${cell} px-1 font-semibold italic`}>
            Jugadores elegibles:
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((player, index) => (
          <tr key={player?.id ?? `empty-${String(index)}`} className="h-[6mm]">
            <td className={`${cell} w-[12mm] text-center text-[11px] font-bold`}>
              {player ? player.bib : '•'}
            </td>
            <td className={`${cell} px-1 text-[11px] font-semibold`}>{player?.name}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The boxes where the captain writes the lineup (A, B, C or X, Y, Z), and signs. */
function LineupBox({ side, positions }: { side: 0 | 1; positions: number }) {
  const letters = LETTERS[side].slice(0, positions);
  return (
    <table className="w-[95mm] border-collapse self-start text-[10px]">
      <thead>
        <tr className="h-[6mm]">
          <th className={`${cell} ${fill} w-[22mm] px-1 text-left font-bold`}>
            Equipo {letters.join('')}
          </th>
          <th className={cell} />
        </tr>
      </thead>
      <tbody>
        {letters.map((letter) => (
          <tr key={letter} className="h-[8mm]">
            <td className={`${cell} ${fill} px-2 text-[16px] font-bold`}>{letter}</td>
            <td className={cell} />
          </tr>
        ))}
        {['Capitán:', 'Firma:'].map((label) => (
          <tr key={label} className="h-[8mm]">
            <td className={`${cell} ${fill} px-1 font-semibold`}>{label}</td>
            <td className={cell} />
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** "C / A o B" reads «C - A o B» on the forms. */
const orderLabel = (label: string) => label.replace(' / ', ' - ');

/** The order of the matches (A vs X, B vs Y…) and the system's name. */
function MatchOrder({ games, system }: { games: EncounterGameView[]; system: string }) {
  return (
    <table className="w-[60mm] border-collapse self-start border-2 border-black text-[10px]">
      <tbody>
        {games.map((game) => (
          <tr key={game.index} className="h-[6mm]">
            <td className={`${cell} px-1 text-center font-bold`}>{orderLabel(game.labels[0])}</td>
            <td className={`${cell} w-[8mm] text-center italic`}>vs</td>
            <td className={`${cell} px-1 text-center font-bold`}>{orderLabel(game.labels[1])}</td>
          </tr>
        ))}
        <tr className="h-[6mm]">
          <td colSpan={3} className={`${cell} ${fill} text-center font-bold uppercase`}>
            {system}
          </td>
        </tr>
      </tbody>
    </table>
  );
}

/** The order of the matches in short (three columns), and the umpires below. */
function OrderAndUmpires({ games }: { games: EncounterGameView[] }) {
  const text = (game: EncounterGameView | undefined) =>
    game ? `${game.labels[0]} vs ${game.labels[1]}`.replaceAll(' / ', ' y ') : '';
  return (
    <table className="w-[95mm] border-collapse self-start text-[10px]">
      <tbody>
        <tr className="h-[7mm]">
          <td className={`${cell} ${fill} px-1 text-center font-bold`}>{text(games.at(0))}</td>
          <td rowSpan={2} className={`${cell} ${fill} px-1 text-center font-bold`}>
            {text(games.at(2))}
          </td>
          <td className={`${cell} ${fill} px-1 text-center font-bold`}>{text(games.at(3))}</td>
        </tr>
        <tr className="h-[7mm]">
          <td className={`${cell} ${fill} px-1 text-center font-bold`}>{text(games.at(1))}</td>
          <td className={`${cell} ${fill} px-1 text-center font-bold`}>{text(games.at(4))}</td>
        </tr>
        <tr className="h-[7mm]">
          <td colSpan={3} className={`${cell} text-center text-[14px] font-bold`}>
            Jueces:
          </td>
        </tr>
        <tr className="h-[6mm]">
          <td className={`${cell} ${fill} w-[12mm] text-center font-semibold`}>Nº</td>
          <td colSpan={2} className={`${cell} ${fill} px-1 font-semibold`}>
            Juez
          </td>
        </tr>
        {[0, 1].map((row) => (
          <tr key={row} className="h-[8mm]">
            <td className={`${cell} text-center`}>•</td>
            <td colSpan={2} className={cell} />
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** One team's half: both teams' players, the lineup boxes, the order (and the umpires). */
function LineupHalf({ side, data }: { side: 0 | 1; data: SheetProps }) {
  const { system, games } = data.encounter;
  const { positions } = teamSize(system);
  return (
    <div className="flex flex-col gap-[3mm] text-[10px] leading-tight">
      <LineupHeader data={data} />
      <div className="flex gap-[10mm]">
        <EligiblePlayers side={data.sides[0]} />
        <EligiblePlayers side={data.sides[1]} />
      </div>
      {side === 0 ? (
        <div className="flex items-start justify-between gap-[6mm]">
          <LineupBox side={0} positions={positions} />
          <MatchOrder games={games} system={TEAM_SYSTEM_NAME[system]} />
        </div>
      ) : (
        <div className="flex items-start justify-between gap-[6mm]">
          <OrderAndUmpires games={games} />
          <LineupBox side={1} positions={positions} />
        </div>
      )}
    </div>
  );
}

/**
 * «Planilla inscripción equipos»: the A B C team's half on top and the X Y Z team's below,
 * to cut and hand to each captain.
 */
export function TeamLineupSheet(props: SheetProps) {
  return (
    <div>
      <LineupHalf side={0} data={props} />
      <div className="my-[8mm] border-t border-dashed border-neutral-500" />
      <LineupHalf side={1} data={props} />
    </div>
  );
}

/* ---------- Planilla encuentro equipos ---------- */

/** A side's label on the block's edge: upright for a letter, sideways for a longer one. */
function SideLabel({ label, doubles }: { label: string; doubles: boolean }) {
  if (label.length === 1) {
    return (
      <div className="flex h-full items-center justify-center text-[15px] font-bold">{label}</div>
    );
  }
  return (
    <div className="flex h-full items-center justify-center">
      <span className="rotate-180 text-[8px] font-bold [writing-mode:vertical-rl]">
        {doubles ? `DOBLES (${label})` : label}
      </span>
    </div>
  );
}

/**
 * The sides of the match on the sheet's left (the ABC team) and right (the XYZ team), by the
 * toss; null while it isn't told (the sheet then has no teams nor players, to write by hand).
 */
function sheetOrder(encounter: EncounterView): [0 | 1, 0 | 1] | null {
  const { abc } = encounter.lineup;
  return abc === null ? null : [abc, abc === 0 ? 1 : 0];
}

/**
 * One match of the encounter, as the individual scoresheet's (yellow): the ABC team on the
 * left and the XYZ team on the right, each side's label on the edges, its player only if the
 * lineup fixes it (A–X, B–Y, Z and C in matches 4 and 5), the umpire's marks and the games in
 * the middle.
 */
function GameBlock({
  data,
  game,
  rowMm,
}: {
  data: SheetProps;
  game: EncounterGameView;
  rowMm: number;
}) {
  const order = sheetOrder(data.encounter);
  // Without the toss the labels are the first team's as ABC (the server's reading).
  const [left, right] = order ?? [0, 1];
  // The doubles and «A o B» / «X o Y» are written by the umpire on the day.
  const sideOf = (side: 0 | 1, letters: 0 | 1): ScoreCardSide => {
    const id = game.players[side]?.at(0);
    const fixed = order !== null && LETTERS[letters].includes(game.labels[side]);
    const player = fixed
      ? teamOf(data.sides[side])?.members.find((member) => member.id === id)
      : undefined;
    return { player: player ?? null, from: '' };
  };
  return (
    <ScoreGrid
      sides={[sideOf(left, 0), sideOf(right, 1)]}
      bestOf={data.bestOf}
      minRows={5}
      rowMm={rowMm}
      signatureMm={7}
      edges={[
        <SideLabel key="abc" label={game.labels[left]} doubles={game.doubles} />,
        <SideLabel key="xyz" label={game.labels[right]} doubles={game.doubles} />,
      ]}
    />
  );
}

/**
 * The columns of the teams row and the result: the code, the name, the middle (VS, or the
 * score's three cells), the name, the code. Both names equally wide, so the middle sits in the
 * centre of the sheet and the VS lines up with the result.
 */
function TeamColumns({ score = false }: { score?: boolean }) {
  return (
    <colgroup>
      <col className="w-[9mm]" />
      <col />
      {score ? (
        <>
          <col className="w-[13mm]" />
          <col className="w-[5mm]" />
          <col className="w-[13mm]" />
        </>
      ) : (
        <col className="w-[31mm]" />
      )}
      <col />
      <col className="w-[9mm]" />
    </colgroup>
  );
}

/** «Planilla encuentro equipos»: the five matches, the result, signatures and umpires. */
export function TeamEncounterSheet(props: SheetProps) {
  const { encounter, schedule } = props;
  // As the form: 5 games a match, more for a longer best of; the five matches fit the page
  // (lower rows with more games).
  const rows = Math.max(5, Math.min(props.bestOf, 9));
  const rowMm = Math.min(5.5, 29 / rows);
  // The ABC team on the left, the XYZ team on the right (blank until the toss is told).
  const order = sheetOrder(encounter);
  const nameAt = (place: 0 | 1) => (order ? teamName(props.sides[order[place]]) : '');
  const teamRow = (
    <tr className="h-[7mm]">
      <td className={`${cell} ${fill} w-[9mm] text-center font-bold`}>{SIDE_CODE[0]}</td>
      <td className={`${cell} px-2 text-center text-[12px] font-bold uppercase`}>{nameAt(0)}</td>
      <td className={`${cell} ${fill} text-center font-bold`}>VS</td>
      <td className={`${cell} px-2 text-center text-[12px] font-bold uppercase`}>{nameAt(1)}</td>
      <td className={`${cell} ${fill} w-[9mm] text-center font-bold`}>{SIDE_CODE[1]}</td>
    </tr>
  );

  return (
    <div className="flex flex-col gap-[2mm] text-[10px] leading-tight text-black">
      {/* Title, encounter, event, stage and table. */}
      <table className="w-full border-collapse border-2 border-black">
        <tbody>
          <tr className="h-[7mm]">
            <td colSpan={4} className={`${cell} ${fill} text-center text-[13px] font-bold`}>
              PLANILLA ENCUENTRO EQUIPOS - {TEAM_SYSTEM_NAME[encounter.system].toUpperCase()}
            </td>
            <td className={`${cell} ${fill} w-[20mm] px-1 font-semibold`}>Encuentro:</td>
            <td className={`${cell} w-[16mm] text-center text-[15px] font-bold`}>
              {props.matchId}
            </td>
          </tr>
          <tr className="h-[6mm]">
            <td className={`${cell} ${fill} w-[15mm] px-1 font-semibold`}>Evento:</td>
            <td className={`${cell} px-1 text-center font-semibold uppercase`}>{props.event}</td>
            <td className={`${cell} ${fill} w-[13mm] px-1 font-semibold`}>Etapa:</td>
            <td className={`${cell} px-1 text-center font-semibold`}>{props.stage}</td>
            <td colSpan={2} className={`${cell} ${fill} px-1 font-semibold`}>
              Mesa <span className="text-[12px] font-bold">{schedule?.table ?? ''}</span>
            </td>
          </tr>
        </tbody>
      </table>

      {/* The two teams. */}
      <table className="w-full table-fixed border-collapse border-2 border-black text-[10px]">
        <TeamColumns />
        <tbody>{teamRow}</tbody>
      </table>
      <div className="flex gap-[10mm]">
        <WriteLine label={`Capitán equipo ${SIDE_CODE[0]}`} className="flex-1" />
        <WriteLine label={`Capitán equipo ${SIDE_CODE[1]}`} className="flex-1" labelRight />
      </div>

      {/* The five matches. */}
      {encounter.games.map((game) => (
        <GameBlock key={game.index} data={props} game={game} rowMm={rowMm} />
      ))}

      {/* The result of the encounter. */}
      <table className="w-full table-fixed border-collapse border-2 border-black text-[10px]">
        <TeamColumns score />
        <tbody>
          <tr className="h-[5mm]">
            <td colSpan={2} className={`${cell} ${fill} text-center font-bold`}>
              EQUIPO {SIDE_CODE[0]}
            </td>
            <td colSpan={3} className={`${cell} ${fill} text-center font-bold`}>
              RESULTADO
            </td>
            <td colSpan={2} className={`${cell} ${fill} text-center font-bold`}>
              EQUIPO {SIDE_CODE[1]}
            </td>
          </tr>
          <tr className="h-[8mm]">
            <td className={`${cell} ${fill} text-center font-bold`}>{SIDE_CODE[0]}</td>
            <td className={`${cell} px-2 text-center text-[11px] font-bold uppercase`}>
              {nameAt(0)}
            </td>
            {/* The score: one cell per team, split by a narrow cell with the dash. */}
            <td className={cell} />
            <td className={`${cell} text-center font-bold`}>-</td>
            <td className={cell} />
            <td className={`${cell} px-2 text-center text-[11px] font-bold uppercase`}>
              {nameAt(1)}
            </td>
            <td className={`${cell} ${fill} text-center font-bold`}>{SIDE_CODE[1]}</td>
          </tr>
        </tbody>
      </table>

      {/* Winner, signatures and umpires. */}
      <div className="flex gap-[6mm]">
        <WriteLine label="Ganador:" className="flex-1" />
        <div className={`${cell} flex h-[7mm] w-[85mm] items-center`}>
          <span className={`flex h-full flex-1 items-center px-2 text-[9px] ${fill}`}>
            Si hay algún reporte en la parte de atrás marque el box
          </span>
          <span className="h-full w-[8mm] border-l border-black" />
        </div>
      </div>
      <div className="flex gap-[6mm]">
        <WriteLine label={`Firma capitán equipo ${SIDE_CODE[0]}`} className="flex-1" />
        <WriteLine label={`Firma capitán equipo ${SIDE_CODE[1]}`} className="flex-1" labelRight />
      </div>
      <div className="flex gap-[6mm]">
        <WriteLine label="Juez 1:" className="flex-1" />
        <WriteLine label="Firma juez:" className="flex-1" />
      </div>
      <div className="flex gap-[6mm]">
        <WriteLine label="Juez 2:" className="flex-1" />
        <WriteLine label="Juez general:" className="flex-1" />
      </div>
    </div>
  );
}
