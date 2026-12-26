import { useOutletContext } from 'react-router-dom';
import {
  participantBib,
  participantDelegation,
  participantName,
  type CategoryView,
  type Division,
  type GroupView,
  type TournamentData,
} from '../../api/types.ts';
import { programEvents } from '../../features/program/events.ts';
import type { Tournament } from '../../features/tournament/useTournament.ts';
import { Sheet } from './PrintLayout.tsx';

// Every drawn group of every competition on landscape pages, to share once the draw is done
// (saved as a PDF from the print dialog): the tournament on top, then one block per
// competition (women's, then men's, then mixed; youngest first), four groups across, each with
// its players' place, Nr., name and league.

const DIVISION_ORDER: Record<Division, number> = { Femenino: 0, Masculino: 1, Mixto: 2 };
const DIVISION_SHORT: Record<Division, string> = {
  Femenino: 'FEM',
  Masculino: 'MAS',
  Mixto: 'MIX',
};
const COUNT_WORDS = [
  '',
  'el primero',
  'los dos primeros',
  'los tres primeros',
  'los cuatro primeros',
];

/** "Clasifican los dos primeros de cada grupo a la segunda fase." */
function qualifyText(count: number): string {
  const who = COUNT_WORDS.at(count) ?? `los ${String(count)} primeros`;
  return `${count === 1 ? 'Clasifica' : 'Clasifican'} ${who} de cada grupo a la segunda fase.`;
}

/** "U11 FEM", "EQUIPOS U15 MAS": the competition, as on the header of its groups. */
function competitionShort(competition: CategoryView): string {
  const modality = competition.modality === 'Individual' ? '' : `${competition.modality} `;
  return `${modality}${competition.category} ${DIVISION_SHORT[competition.division]}`.toUpperCase();
}

/** "GRUPO 3"; in «Grupos sucesivos», "2.ª RONDA · GRUPO 1" or "GRUPO FINAL". */
function groupTitle(competition: CategoryView, group: GroupView): string {
  const round = competition.groupRounds?.rounds.find((entry) => entry.number === group.round);
  if (round?.final) return 'GRUPO FINAL';
  const name = `GRUPO ${group.name}`;
  return round && round.number > 1 ? `${round.name.toUpperCase()} · ${name}` : name;
}

export function AllGroupsSheetPage() {
  const { data } = useOutletContext<Tournament>();
  return <GroupsDrawSheet data={data} />;
}

/**
 * The drawn groups on landscape pages: every competition's, or only `only`'s (the public
 * portal prints the one shown). Each group's players in the order of the draw, no results.
 */
export function GroupsDrawSheet({
  data,
  only = null,
}: {
  data: Pick<TournamentData, 'name' | 'settings' | 'categories' | 'eventCodes'>;
  /** A competition's key: only its groups (its colour is still the one it has among all). */
  only?: string | null;
}) {
  const colors = new Map(programEvents(data).map((event) => [event.key, event.color]));
  const modalities = [...new Set(data.categories.map((competition) => competition.modality))];
  const drawn = data.categories
    .filter((competition) => only === null || competition.name === only)
    .filter((competition) => (competition.groupStage?.groups.length ?? 0) > 0)
    .toSorted(
      (a, b) =>
        modalities.indexOf(a.modality) - modalities.indexOf(b.modality) ||
        DIVISION_ORDER[a.division] - DIVISION_ORDER[b.division],
    );
  // «Grupos sucesivos»: always the 1st and 2nd of each group.
  const qualifiers = drawn.every((competition) => competition.groupRounds)
    ? 2
    : data.settings.qualifiersPerGroup;

  return (
    <Sheet landscape>
      <h1 className="text-center text-[22px] leading-none font-bold uppercase">{data.name}</h1>
      {drawn.length === 0 ? (
        <p className="mt-6 text-center text-[12px]">Todavía no hay grupos sorteados.</p>
      ) : (
        <>
          {/* «Todos contra todos»: one group, its table is the result (nobody goes on). */}
          {drawn.every((competition) => competition.singleGroup) ? (
            <div className="mb-3" />
          ) : (
            <p className="mt-1 mb-3 text-center text-[11px]">{qualifyText(qualifiers)}</p>
          )}
          <div className="flex flex-col gap-[3mm]">
            {drawn.map((competition) => (
              <section
                key={competition.name}
                aria-label={competition.name}
                className="grid break-inside-avoid grid-cols-4 gap-x-[3mm] gap-y-[2.5mm]"
              >
                {competition.groupStage?.groups.map((group) => (
                  <GroupBox
                    key={`${String(group.round)}-${group.name}`}
                    title={`${competitionShort(competition)} ${groupTitle(competition, group)}`}
                    color={colors.get(competition.name) ?? '#d9d9d9'}
                    group={group}
                  />
                ))}
              </section>
            ))}
          </div>
        </>
      )}
    </Sheet>
  );
}

/** One group: its title on the competition's color, then a row per player. */
function GroupBox({ title, color, group }: { title: string; color: string; group: GroupView }) {
  return (
    <table className="w-full table-fixed border-collapse break-inside-avoid border border-black text-[8px]">
      <colgroup>
        <col className="w-[4mm]" />
        <col className="w-[8mm]" />
        <col />
        <col className="w-[21mm]" />
      </colgroup>
      <thead>
        <tr>
          <th
            colSpan={4}
            className="border-b border-black px-1 py-[0.6mm] text-[9px] font-bold uppercase"
            style={{ backgroundColor: color }}
          >
            {title}
          </th>
        </tr>
        <tr className="text-[6.5px] font-bold">
          <th colSpan={3} className="border-b border-black text-center">
            NOMBRE
          </th>
          <th className="border-b border-black pr-1 text-right">LIGA</th>
        </tr>
      </thead>
      <tbody>
        {group.players.map((player, index) => (
          <tr key={player.id} className="border-b border-black/30 last:border-b-0">
            <td className="pl-1">{index + 1}</td>
            <td className="bg-[#fff200] px-1 font-bold italic">{participantBib(player)}</td>
            <td className="truncate px-1 font-bold">{participantName(player)}</td>
            <td className="truncate pr-1 text-right text-[6.5px] font-semibold text-red-600">
              {participantDelegation(player)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
