import { useOutletContext, useParams } from 'react-router-dom';
import type { GroupView, TournamentView } from '../../api/types.ts';
import { ScoreGrid, SheetHeading } from '../../features/print/MatchScoreCard.tsx';
import { groupMatchNumber, groupRoundText } from '../../features/print/printing.ts';
import { SHEET_FILL } from '../../features/print/sheetStyles.ts';
import { competitionTitle } from '../../features/print/report.ts';
import { dateRangeText } from '../../features/tournament/settingsText.ts';
import type { Tournament } from '../../features/tournament/useTournament.ts';
import { Sheet } from './PrintLayout.tsx';

// Group scoresheet for the referee, as the federation's: the individual sheet's heading
// (tournament, «PLANILLA PARTIDO INDIVIDUAL», match number, event, stage, day, time and
// table), one block per match in order of play with every game row (crossed out beyond the
// best of), and at the foot the winner, the report box, the umpires, their signature and the
// referee's validation.

const cell = 'border border-black';
/** The yellow of the federation's forms, on the labels and headers. */
const fill = SHEET_FILL;
/** Game rows of each match, as the printed form: 7, crossed out beyond the best of. */
const GAME_ROWS = 7;
/**
 * Height of a game row: a group of 4 (six matches) fits on one A4 page with ~20mm to spare,
 * so a printer's own margins or scale don't cut the foot.
 */
const ROW_MM = 3.8;

/** One group's sheet, or every group's (grupo/todos), each on its own page. */
export function GroupSheetPage() {
  const { view } = useOutletContext<Tournament>();
  const { groupIndex = '0' } = useParams();
  const groups = view.groupStage?.groups ?? [];
  const indexes = groupIndex === 'todos' ? groups.map((_, index) => index) : [Number(groupIndex)];
  const chosen = indexes.flatMap((index) => {
    const group = groups.at(index);
    return group ? [{ group, index }] : [];
  });
  if (chosen.length === 0) return <p className="py-24 text-center">Ese grupo no existe.</p>;
  return (
    <>
      {chosen.map(({ group, index }) => (
        <GroupSheet key={group.name} view={view} group={group} groupIndex={index} />
      ))}
    </>
  );
}

function GroupSheet({
  view,
  group,
  groupIndex,
}: {
  view: TournamentView;
  group: GroupView;
  groupIndex: number;
}) {
  const { settings } = view;
  // When and where the group starts: its first scheduled match (from the program or set by
  // hand). Blank boxes otherwise, to write by hand.
  const first = group.matches
    .map((match) => match.schedule)
    .filter((schedule) => schedule !== null)
    .toSorted((a, b) =>
      `${a.date ?? '9999'} ${a.time ?? '99'}`.localeCompare(
        `${b.date ?? '9999'} ${b.time ?? '99'}`,
      ),
    )
    .at(0);
  // «Partido»: the ID of the group's first match, as the federation's sheet.
  const opening = group.matches.at(0);
  const matchId = opening
    ? String(groupMatchNumber(view.groupStage?.groups ?? [], groupIndex, opening.index))
    : '';

  return (
    <Sheet>
      <div className="flex flex-col gap-[2mm] text-[10px] leading-tight text-black">
        <SheetHeading
          tournament={{
            name: view.name,
            dates: dateRangeText(settings),
            location: settings.location,
          }}
          matchId={matchId}
          idLabel="Partido:"
          event={competitionTitle(view.competition)}
          stage={`Grupo ${group.name} - ${groupRoundText(0)}`}
          schedule={first ?? null}
        />

        {/* The matches, in order of play, a little apart so each reads as its own block. */}
        <div className="mt-[1mm] flex flex-col gap-[2mm]">
          {framesOf(group).map((players) => (
            <MatchFrame
              key={players.join('-')}
              group={group}
              players={players}
              bestOf={settings.setsPerMatch}
            />
          ))}
        </div>

        <SheetFoot />
      </div>
    </Sheet>
  );
}

/** Group of 4's order of play (1-3, 2-4, 1-2, 3-4, 1-4, 2-3), as the server's. */
const ORDER_4: readonly (readonly [number, number])[] = [
  [0, 2],
  [1, 3],
  [0, 1],
  [2, 3],
  [0, 3],
  [1, 2],
];

/**
 * The players (by place in the group) of each block, in order of play. A group of 3 goes on
 * the sheet of a group of 4 with a bye as the 4th, so every sheet looks the same: its order
 * (1-3, 1-2, 2-3) is the group of 4's without the 4th's matches, which show the bye.
 */
function framesOf(group: GroupView): (readonly [number, number])[] {
  if (group.players.length === 3) return [...ORDER_4];
  return group.matches.map((match) => match.players);
}

/**
 * One match: the individual sheet's players and games, with every game row. Against the bye
 * (the 4th of a group of 3) it isn't played: «BYE» on that side and every game crossed out.
 */
function MatchFrame({
  group,
  players,
  bestOf,
}: {
  group: GroupView;
  players: readonly [number, number];
  bestOf: number;
}) {
  const [first, second] = players;
  const side = (position: number) => ({
    player: group.players.at(position) ?? null,
    from:
      position < group.players.length ? `${String(position + 1)} del Grupo ${group.name}` : 'BYE',
    position: position + 1,
  });
  const bye = players.some((position) => position >= group.players.length);
  return (
    <ScoreGrid
      sides={[side(first), side(second)]}
      bestOf={bye ? 0 : bestOf}
      minRows={GAME_ROWS}
      rowMm={ROW_MM}
      signatureMm={8}
      compact
    />
  );
}

/**
 * The foot of the sheet, as the federation's: the group's winner (Nr. and name) and the box
 * for a report on the back; the umpires and their signature, and the referee's validation.
 */
function SheetFoot() {
  return (
    <div className="mt-[2mm] flex break-inside-avoid flex-col gap-[3mm] text-[10px]">
      <div className="flex items-center gap-[6mm]">
        <div className={`${cell} flex h-[8mm] flex-1`}>
          <span
            className={`flex w-[20mm] items-center border-r border-black px-2 font-semibold ${fill}`}
          >
            Ganador:
          </span>
          <span className="flex gap-[6mm] px-1 text-[6px] text-neutral-600">
            <span>Nr.</span>
            <span>Nombre</span>
          </span>
        </div>
        <table className="flex-1 border-collapse">
          <tbody>
            <tr className="h-[6mm]">
              <td className={`${cell} ${fill} px-2 text-center`}>
                Si hay reporte atrás marque la casilla:
              </td>
              <td className={`${cell} w-[8mm]`} />
            </tr>
          </tbody>
        </table>
      </div>

      <div className="flex gap-[6mm]">
        <table className="flex-1 border-collapse">
          <tbody>
            {['Juez 1:', 'Juez 2:'].map((label) => (
              <tr key={label} className="h-[6mm]">
                <td className={`${cell} ${fill} w-[26mm] px-2 font-semibold`}>{label}</td>
                <td className={`${cell} w-[10mm]`} />
                <td className={cell} />
              </tr>
            ))}
          </tbody>
        </table>
        <table className="flex-1 border-collapse">
          <tbody>
            {['Firma Jueces', 'Validación Referee'].map((label) => (
              <tr key={label} className="h-[6mm]">
                <td className={`${cell} ${fill} w-[34mm] px-2 font-semibold`}>{label}</td>
                <td className={cell} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
