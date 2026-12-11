import { useState } from 'react';
import { useOutletContext, useParams } from 'react-router-dom';
import {
  participantBib,
  participantName,
  type GroupView,
  type MatchView,
  type TournamentView,
} from '../../api/types.ts';
import { delegationCodeOf } from '../../features/participants/delegations.ts';
import { shortDayText } from '../../features/matches/schedule.ts';
import { ScoreGrid } from '../../features/print/MatchScoreCard.tsx';
import { SHEET_FILL } from '../../features/print/sheetStyles.ts';
import { competitionTitle } from '../../features/print/report.ts';
import type { Tournament } from '../../features/tournament/useTournament.ts';
import { Sheet } from './PrintLayout.tsx';

// Group scoresheet for the referee, as the federation's: the tournament, the category,
// group, time, date and table boxes; one block per match in order of play, the same as the
// individual sheet's players and games (with the match ID instead of the coach's color),
// then the players' table (cross results, points and position) with the umpire's name and
// signature, and when it was printed.

const cell = 'border border-black';
/** The yellow of the federation's forms, on the labels and headers. */
const fill = SHEET_FILL;
/**
 * Height of each match's games, whatever the best of: 5 rows of 5.1mm, 7 narrower ones, 3
 * taller ones. So a group of 4 (six matches) always fits on a page.
 */
const GAMES_MM = 25.5;

/** One group's sheet, or every group's (grupo/todos), each on its own page. */
export function GroupSheetPage() {
  const { view } = useOutletContext<Tournament>();
  const { groupIndex = '0' } = useParams();
  // When it was printed, at the foot of the sheet (as the federation's).
  const [printedAt] = useState(() => new Date());
  const groups = view.groupStage?.groups ?? [];
  const indexes = groupIndex === 'todos' ? groups.map((_, index) => index) : [Number(groupIndex)];
  const chosen = indexes.flatMap((index) => groups.at(index) ?? []);
  if (chosen.length === 0) return <p className="py-24 text-center">Ese grupo no existe.</p>;
  return (
    <>
      {chosen.map((group) => (
        <GroupSheet key={group.name} view={view} group={group} printedAt={printedAt} />
      ))}
    </>
  );
}

/** A labelled box of the header: the label (yellow) on top, the value below. */
function HeaderBox({
  label,
  value,
  className = '',
}: {
  label: string;
  value?: string;
  className?: string;
}) {
  return (
    <div className={`flex flex-col items-center ${className}`}>
      <span
        className={`${cell} ${fill} w-full border-b-0 text-center text-[7px] font-semibold tracking-wide uppercase`}
      >
        {label}
      </span>
      <span
        className={`${cell} flex h-[5mm] w-full items-center justify-center px-1 text-[10px] font-semibold uppercase`}
      >
        {value}
      </span>
    </div>
  );
}

function GroupSheet({
  view,
  group,
  printedAt,
}: {
  view: TournamentView;
  group: GroupView;
  printedAt: Date;
}) {
  const { settings } = view;
  const size = group.players.length;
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

  return (
    <Sheet>
      <div className="flex flex-col text-[10px] leading-tight text-black">
        <h1 className="text-center text-[17px] font-bold tracking-wide uppercase">{view.name}</h1>

        {/* Category, group, time, date and table. */}
        <div className="mt-[5mm] flex items-end gap-[4mm]">
          <HeaderBox
            label="Categoría"
            value={competitionTitle(view.competition)}
            className="flex-[3]"
          />
          <HeaderBox label="Grupo" value={group.name} className="flex-1" />
          <HeaderBox label="Hora" value={first?.time ?? undefined} className="flex-1" />
          <HeaderBox
            label="Fecha"
            value={first?.date ? shortDayText(first.date) : undefined}
            className="flex-[1.5]"
          />
          <HeaderBox
            label="Mesa"
            value={first?.table === null || !first ? undefined : String(first.table)}
            className="flex-[0.8]"
          />
        </div>

        {/* The matches, in order of play. */}
        {/* Well apart, so each match reads as its own block. */}
        <div className="mt-[4mm] flex flex-col gap-[4.5mm]">
          {group.matches.map((match) => (
            <MatchFrame
              key={match.index}
              group={group}
              match={match}
              bestOf={settings.setsPerMatch}
            />
          ))}
        </div>

        {/* The players' table, with the umpire's name and signature beside it. */}
        <div className="mt-[5mm] flex break-inside-avoid items-end gap-[5mm]">
          <table className="flex-[3] border-collapse text-[10px]">
            <thead>
              <tr className="h-[5mm] text-[8px]">
                <th className="w-[5mm]" />
                <th className={`${cell} ${fill} w-[8mm] font-semibold`}>Nr.</th>
                <th className={`${cell} ${fill} px-1 text-left font-semibold`}>NOMBRE</th>
                <th className={`${cell} ${fill} w-[20mm] font-semibold`}>DELEGACIÓN</th>
                {group.players.map((_, index) => (
                  <th key={index} className={`${cell} ${fill} w-[8mm] font-semibold`}>
                    {index + 1}
                  </th>
                ))}
                <th className={`${cell} ${fill} w-[8mm] font-semibold`}>Pts</th>
                <th className={`${cell} ${fill} w-[8mm] font-semibold`}>Pos.</th>
              </tr>
            </thead>
            <tbody>
              {group.players.map((player, row) => (
                <tr key={player.id} className="h-[6.5mm]">
                  <td className="pr-1 text-right text-[8px]">{row + 1}</td>
                  <td className={`${cell} text-center font-semibold`}>{participantBib(player)}</td>
                  <td className={`${cell} px-1 font-semibold`}>{participantName(player)}</td>
                  <td className={`${cell} text-center text-[8px] uppercase`}>
                    {delegationCodeOf(player) ?? ''}
                  </td>
                  {Array.from({ length: size }, (_, column) => (
                    <td
                      key={column}
                      className={`${cell} ${column === row ? 'bg-neutral-400' : ''}`}
                    />
                  ))}
                  <td className={cell} />
                  <td className={cell} />
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex flex-[2] flex-col gap-[7mm] pb-1 text-[10px]">
            <p className="flex items-end gap-2">
              ÁRBITRO <span className="flex-1 border-b border-black" />
            </p>
            <p className="flex items-end gap-2">
              FIRMA <span className="flex-1 border-b border-black" />
            </p>
          </div>
        </div>

        <p className="mt-[3mm] text-[8px] text-neutral-600">{printedAt.toLocaleString('es-CO')}</p>
      </div>
    </Sheet>
  );
}

/** One match: the individual sheet's players and games, without the boxes over the players
 * nor the crossed-out games beyond the best of (to fit the whole group on a page). */
function MatchFrame({
  group,
  match,
  bestOf,
}: {
  group: GroupView;
  match: MatchView;
  bestOf: number;
}) {
  const [first, second] = match.players;
  const side = (position: number) => ({
    player: group.players.at(position) ?? null,
    from: `${String(position + 1)} del Grupo ${group.name}`,
    position: position + 1,
  });
  return (
    <ScoreGrid
      sides={[side(first), side(second)]}
      bestOf={bestOf}
      minRows={1}
      rowMm={GAMES_MM / Math.max(bestOf, 1)}
      signatureMm={10}
      compact
    />
  );
}
