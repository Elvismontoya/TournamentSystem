import {
  isTeam,
  teamSize,
  TEAM_SYSTEM_NAME,
  type EncounterView,
  type MatchSchedule,
  type Player,
  type Team,
} from '../../api/types.ts';
import { shortDayText } from '../matches/schedule.ts';
import { delegationCodeOf } from '../participants/delegations.ts';
import type { ScoreCardSide } from './MatchScoreCard.tsx';

// The two printed sheets of an encounter between two teams (Equipos), as the federation's:
// - «Planilla inscripción equipos»: handed to each team before the encounter, in two halves
//   (A B C on top, X Y Z below, cut along the dashed line) with the team's players and the
//   boxes where its captain writes who plays at each position and the doubles.
// - «Planilla encuentro equipos»: the five matches with their games and the umpire's marks
//   (Serv, A, AR1, AR2, T O), the score of the encounter, signatures and umpires. The
//   lineups entered in the app are printed on it.
// One A4 page each.

const cell = 'border border-black';
const LETTERS: [readonly string[], readonly string[]] = [
  ['A', 'B', 'C'],
  ['X', 'Y', 'Z'],
];
const MARKS = ['Serv', 'A', 'AR1', 'AR2', 'T O'];
/** The team's side on the sheets: A B C (first) or X Y Z (second). */
const sideName = (side: 0 | 1, positions: number) =>
  `Equipo ${LETTERS[side].slice(0, positions).join(' ')}`;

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

/** The tournament on top of a sheet. */
function TournamentBox({ tournament }: Pick<SheetProps, 'tournament'>) {
  return (
    <div className="border-2 border-black px-2 py-1 text-center">
      <p className="text-[13px] font-bold uppercase">{tournament.name}</p>
      <p className="text-[9px] uppercase">
        {[tournament.dates, tournament.location].filter(Boolean).join(' - ')}
      </p>
    </div>
  );
}

/** Sheet title, Match ID, event, stage, day, time and table (blank boxes when unscheduled). */
function HeaderTable({
  title,
  matchId,
  event,
  stage,
  schedule,
}: {
  title: string;
  matchId: string;
  event: string;
  stage: string;
  schedule: MatchSchedule | null;
}) {
  return (
    <table className="w-full border-collapse border-2 border-black">
      <tbody>
        <tr>
          <td colSpan={4} className={`${cell} py-0.5 text-center text-[14px] tracking-wide`}>
            {title}
          </td>
          <td className={`${cell} w-[20mm] px-1 text-[11px]`}>Match ID:</td>
          <td colSpan={2} className={`${cell} text-center text-[15px] font-bold`}>
            {matchId}
          </td>
        </tr>
        <tr>
          <td className={`${cell} w-[16mm] px-1 text-[11px]`}>Evento:</td>
          <td className={`${cell} px-1 text-center text-[11px] font-semibold uppercase`}>
            {event}
          </td>
          <td className={`${cell} w-[14mm] px-1 text-[11px]`}>Etapa:</td>
          <td className={`${cell} px-1 text-center text-[11px] font-semibold`}>{stage}</td>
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
          <td className={`${cell} w-[18mm] px-1 text-[11px]`}>
            Mesa{' '}
            {schedule?.table !== null && schedule?.table !== undefined && (
              <span className="font-bold">{schedule.table}</span>
            )}
          </td>
        </tr>
      </tbody>
    </table>
  );
}

/** A labelled line to write on (name, signature). */
function WriteLine({ label, className = '' }: { label: string; className?: string }) {
  return (
    <div className={`${cell} flex h-[8mm] ${className}`}>
      <span className="flex w-[30mm] shrink-0 items-center border-r border-black px-2 text-[10px]">
        {label}
      </span>
      <span className="flex-1" />
    </div>
  );
}

/* ---------- Planilla inscripción equipos ---------- */

/** One team's half: its players and the boxes for its lineup. */
function LineupHalf({ side, data }: { side: 0 | 1; data: SheetProps }) {
  const team = teamOf(data.sides[side]);
  const code = team ? delegationCodeOf(team) : null;
  const { positions } = teamSize(data.encounter.system);
  const letters = LETTERS[side].slice(0, positions);
  const olympic = data.encounter.system !== 'corbillon';
  // Up to 4 players a team: always 4 rows, to write a late one by hand.
  const rows: (Player | null)[] = Array.from(
    { length: 4 },
    (_, index) => team?.members.at(index) ?? null,
  );
  const third = letters.at(2) ?? '';
  const doublesHint = olympic
    ? `${third} con ${letters.at(0) ?? ''} o con ${letters.at(1) ?? ''}`
    : 'Dos jugadores del equipo';

  return (
    <div className="flex h-[128mm] flex-col gap-[2mm] text-[10px] leading-tight">
      <TournamentBox tournament={data.tournament} />
      <HeaderTable
        title="PLANILLA INSCRIPCIÓN EQUIPOS"
        matchId={data.matchId}
        event={data.event}
        stage={data.stage}
        schedule={data.schedule ?? null}
      />

      {/* The team and its rival. */}
      <div className="flex items-center justify-between gap-3 border-2 border-black px-2 py-1">
        <p className="text-[12px]">
          <span className="font-bold">{sideName(side, positions)}:</span>{' '}
          {team ? (
            <span className="font-bold uppercase">
              {team.name}
              {code && ` (${code})`}
            </span>
          ) : (
            <span className="text-neutral-600 italic">{data.sides[side].from}</span>
          )}
        </p>
        <p className="text-[10px] text-neutral-700">
          Contra:{' '}
          {teamOf(data.sides[side === 0 ? 1 : 0])?.name ?? data.sides[side === 0 ? 1 : 0].from}
        </p>
      </div>

      <div className="flex flex-1 gap-[4mm]">
        {/* The team's players. */}
        <table className="w-[88mm] self-start border-collapse">
          <thead>
            <tr className="h-[6mm] text-[10px]">
              <th className={`${cell} w-[14mm] font-semibold`}>Nr.</th>
              <th className={`${cell} px-1 text-left font-semibold`}>Jugadores del equipo</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((player, index) => (
              <tr key={player?.id ?? `empty-${String(index)}`} className="h-[7.5mm]">
                <td className={`${cell} text-center text-[12px] font-bold`}>{player?.bib}</td>
                <td className={`${cell} px-1 text-[11px] font-semibold`}>{player?.name}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* The lineup: written by the captain. */}
        <table className="flex-1 self-start border-collapse">
          <thead>
            <tr className="h-[6mm] text-[10px]">
              <th className={`${cell} w-[14mm] font-semibold`}>Posición</th>
              <th className={`${cell} w-[16mm] font-semibold`}>Nr.</th>
              <th className={`${cell} px-1 text-left font-semibold`}>Nombre</th>
            </tr>
          </thead>
          <tbody>
            {letters.map((letter) => (
              <tr key={letter} className="h-[7.5mm]">
                <td className={`${cell} text-center text-[15px] font-bold`}>{letter}</td>
                <td className={cell} />
                <td className={cell} />
              </tr>
            ))}
            <tr className="h-[7.5mm]">
              <td rowSpan={2} className={`${cell} text-center text-[10px] leading-tight`}>
                Dobles
                <span className="block text-[8px] text-neutral-600">{doublesHint}</span>
              </td>
              <td className={cell} />
              <td className={cell} />
            </tr>
            <tr className="h-[7.5mm]">
              <td className={cell} />
              <td className={cell} />
            </tr>
          </tbody>
        </table>
      </div>

      <div className="flex gap-[4mm]">
        <WriteLine label="Capitán" className="flex-1" />
        <WriteLine label="Firma" className="flex-1" />
      </div>
      <div className="flex gap-[4mm]">
        <WriteLine label="Juez" className="flex-1" />
        <WriteLine label="Hora de entrega" className="flex-1" />
      </div>
    </div>
  );
}

/**
 * «Planilla inscripción equipos»: the A B C team's half on top and the X Y Z team's below,
 * to cut and hand to each captain.
 */
export function TeamLineupSheet(props: SheetProps) {
  return (
    <>
      <LineupHalf side={0} data={props} />
      <div className="my-[4mm] border-t border-dashed border-neutral-400" />
      <LineupHalf side={1} data={props} />
    </>
  );
}

/* ---------- Planilla encuentro equipos ---------- */

/** "12 · Ana Pérez" (or "12 / 15 · Ana Pérez / Eva Gil"), or empty while not known. */
function playersText(ids: string[] | null, team: Team | null): string {
  if (!ids || !team) return '';
  const players = ids.flatMap((id) => {
    const player = team.members.find((member) => member.id === id);
    return player ? [player] : [];
  });
  if (players.length !== ids.length) return '';
  return `${players.map((player) => String(player.bib)).join(' / ')} · ${players
    .map((player) => player.name)
    .join(' / ')}`;
}

/** Each team's lineup, as entered in the app (blank lines to write it otherwise). */
function LineupBox({ side, data }: { side: 0 | 1; data: SheetProps }) {
  const team = teamOf(data.sides[side]);
  const { positions } = teamSize(data.encounter.system);
  const letters = LETTERS[side].slice(0, positions);
  const lineup = data.encounter.lineup.players[side];
  const doubles = data.encounter.lineup.doubles[side];
  return (
    <table className="flex-1 border-collapse text-[10px]">
      <tbody>
        {letters.map((letter, index) => {
          const id = lineup?.at(index);
          return (
            <tr key={letter} className="h-[6mm]">
              <td className={`${cell} w-[9mm] text-center text-[12px] font-bold`}>{letter}</td>
              <td className={`${cell} px-1 font-semibold`}>
                {playersText(id === undefined ? null : [id], team)}
              </td>
            </tr>
          );
        })}
        <tr className="h-[6mm]">
          <td className={`${cell} text-center text-[9px]`}>Dobles</td>
          <td className={`${cell} px-1 font-semibold`}>{playersText(doubles, team)}</td>
        </tr>
      </tbody>
    </table>
  );
}

/** One match of the encounter: a row per side with its marks and games. */
function GameBlock({ data, index, columns }: { data: SheetProps; index: number; columns: number }) {
  const game = data.encounter.games.at(index);
  if (!game) return null;
  const teams = [teamOf(data.sides[0]), teamOf(data.sides[1])] as const;
  return (
    <table className="w-full table-fixed break-inside-avoid border-collapse text-[10px]">
      <colgroup>
        <col className="w-[22mm]" />
        <col />
        {MARKS.map((mark) => (
          <col key={mark} className={mark === 'Serv' ? 'w-[8mm]' : 'w-[6.5mm]'} />
        ))}
        {Array.from({ length: columns }, (_, set) => (
          <col key={set} className="w-[9mm]" />
        ))}
        <col className="w-[10mm]" />
        <col className="w-[16mm]" />
      </colgroup>
      <thead>
        <tr className="h-[5mm] text-[9px]">
          <th className={`${cell} text-[10px] font-bold`}>
            Partido {index + 1}
            {game.doubles && ' · Dobles'}
          </th>
          <th className={`${cell} px-1 text-left font-normal`}>Jugador</th>
          {MARKS.map((mark) => (
            <th key={mark} className={`${cell} font-normal`}>
              {mark}
            </th>
          ))}
          {Array.from({ length: columns }, (_, set) => (
            <th key={set} className={`${cell} font-normal`}>
              {set + 1}
            </th>
          ))}
          <th className={`${cell} font-normal`}>Sets</th>
          <th className={`${cell} font-normal`}>Encuentro</th>
        </tr>
      </thead>
      <tbody>
        {([0, 1] as const).map((side) => (
          <tr key={side} className="h-[7.5mm]">
            <td className={`${cell} text-center text-[12px] font-bold`}>{game.labels[side]}</td>
            <td className={`${cell} truncate px-1 text-[11px] font-semibold`}>
              {playersText(game.players[side], teams[side])}
            </td>
            {MARKS.map((mark) => (
              <td key={mark} className={cell} />
            ))}
            {Array.from({ length: columns }, (_, set) => (
              <td
                key={set}
                className={`${cell} text-center text-[14px] leading-none font-black text-neutral-500`}
              >
                {set >= data.bestOf && 'X'}
              </td>
            ))}
            <td className={cell} />
            {side === 0 && (
              // The running score of the encounter after this match ("2 - 1").
              <td rowSpan={2} className={`${cell} text-center text-[12px]`}>
                –
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** «Planilla encuentro equipos»: the five matches, the result, signatures and umpires. */
export function TeamEncounterSheet(props: SheetProps) {
  const { encounter } = props;
  const { positions } = teamSize(encounter.system);
  const teams = [teamOf(props.sides[0]), teamOf(props.sides[1])] as const;
  // As the form: 5 games a match, more for a best of 7 (the ones beyond it crossed out).
  const columns = Math.min(Math.max(props.bestOf, 5), 7);
  const teamCell = (side: 0 | 1) => {
    const team = teams[side];
    return (
      <td className={`${cell} px-2 text-center`}>
        {team ? (
          <>
            <p className="text-[13px] font-bold uppercase">{team.name}</p>
            <p className="text-[10px]">{delegationCodeOf(team)}</p>
          </>
        ) : (
          <p className="text-[11px] text-neutral-600 italic">{props.sides[side].from}</p>
        )}
      </td>
    );
  };

  return (
    <div className="flex flex-col gap-[2.5mm] text-[10px] leading-tight text-black">
      <TournamentBox tournament={props.tournament} />
      <HeaderTable
        title={`PLANILLA ENCUENTRO EQUIPOS · ${TEAM_SYSTEM_NAME[encounter.system].toUpperCase()}`}
        matchId={props.matchId}
        event={props.event}
        stage={props.stage}
        schedule={props.schedule ?? null}
      />

      {/* The two teams and the result of the encounter. */}
      <table className="w-full border-collapse border-2 border-black">
        <tbody>
          <tr className="h-[5mm] text-[9px]">
            <td className={`${cell} text-center`}>{sideName(0, positions)}</td>
            <td colSpan={3} className={`${cell} w-[40mm] text-center`}>
              Resultado
            </td>
            <td className={`${cell} text-center`}>{sideName(1, positions)}</td>
          </tr>
          <tr className="h-[12mm]">
            {teamCell(0)}
            <td className={`${cell} w-[14mm]`} />
            <td className="w-[12mm] text-center text-[16px] font-bold">–</td>
            <td className={`${cell} w-[14mm]`} />
            {teamCell(1)}
          </tr>
        </tbody>
      </table>

      {/* The lineups. */}
      <div className="flex gap-[4mm]">
        <LineupBox side={0} data={props} />
        <LineupBox side={1} data={props} />
      </div>

      {/* The five matches. */}
      {encounter.games.map((game) => (
        <GameBlock key={game.index} data={props} index={game.index} columns={columns} />
      ))}

      {/* Winner and signatures. */}
      <div className="flex gap-[4mm]">
        <WriteLine label="Ganador" className="flex-1" />
      </div>
      <div className="flex gap-[4mm]">
        <WriteLine
          label={`Capitán ${LETTERS[0].slice(0, positions).join('')}`}
          className="flex-1"
        />
        <WriteLine
          label={`Capitán ${LETTERS[1].slice(0, positions).join('')}`}
          className="flex-1"
        />
      </div>
      <div className="flex gap-[4mm]">
        <WriteLine label="Juez 1" className="flex-1" />
        <WriteLine label="Juez 2" className="flex-1" />
      </div>
      <div className="flex gap-[4mm]">
        <WriteLine label="Juez General" className="flex-1" />
        <div className={`${cell} flex h-[8mm] flex-1 items-center`}>
          <span className="flex-1 px-2 text-center text-[10px]">
            Si hay reporte atrás marque la casilla:
          </span>
          <span className="h-full w-[8mm] border-l border-black" />
        </div>
      </div>
    </div>
  );
}
