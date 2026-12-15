import { Fragment, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  isPair,
  playsRoundRobin,
  participantBib,
  participantDelegation,
  participantName,
  type CategoryView,
  type Participant,
  type GroupView,
  type TieDetail,
  type TieStats,
  type TournamentData,
} from '../../api/types.ts';
import {
  competitionTitle,
  groupMatch,
  leagueOf,
  medalLabel,
  podium,
  positionLabels,
  reportCategories,
  reportLeagues,
  scoreText,
} from '../../features/print/report.ts';
import { shortDayText } from '../../features/matches/schedule.ts';
import { dateRangeText } from '../../features/tournament/settingsText.ts';
import type { Tournament } from '../../features/tournament/useTournament.ts';
import { BracketSheets } from './BracketHalfPage.tsx';
import { Sheet } from './PrintLayout.tsx';

// The tournament's report ("libro de resultados"), like the federation's: cover, leagues,
// and for each category its medals and final positions, its groups (results and tables) and
// its bracket with the results; doubles and mixed doubles, their medals and brackets (no
// list of pairs). Everything comes from the API's data; printed or saved as PDF.

const cell = 'border border-black px-1';
const head = `${cell} bg-neutral-200 font-semibold`;
/** A table as wide as its content (no spare space), one line per row, centered. */
const fitTable = 'mx-auto w-auto border-collapse whitespace-nowrap [&_td]:px-2 [&_th]:px-2';

function Cover({ data }: { data: TournamentData }) {
  const dates = dateRangeText(data.settings);
  return (
    <Sheet>
      <div className="flex min-h-[250mm] flex-col items-center justify-center gap-6 text-center">
        <p className="text-sm tracking-[0.3em] uppercase">{data.settings.sport}</p>
        <h1 className="text-5xl leading-tight font-bold">
          LIBRO DE
          <br />
          RESULTADOS
        </h1>
        <div className="mt-4 space-y-1">
          <p className="text-2xl font-semibold">{data.name}</p>
          {dates && <p className="text-base">{dates}</p>}
          {data.settings.location && <p className="text-base">{data.settings.location}</p>}
        </div>
      </div>
    </Sheet>
  );
}

function Leagues({ data }: { data: TournamentData }) {
  const leagues = reportLeagues(data.players);
  return (
    <Sheet>
      <h2 className="mb-4 border border-black bg-neutral-200 py-1 text-center text-base font-bold">
        LIGAS PARTICIPANTES
      </h2>
      <table className={`${fitTable} text-[12px]`}>
        <thead>
          <tr>
            <th className={head}>#</th>
            <th className={`${head} text-left`}>LIGA</th>
            <th className={head}>CÓDIGO</th>
          </tr>
        </thead>
        <tbody>
          {leagues.map((league, index) => (
            <tr key={league.name}>
              <td className={`${cell} text-center`}>{index + 1}</td>
              <td className={`${cell} font-semibold uppercase`}>{league.name}</td>
              <td className={`${cell} text-center font-semibold`}>{league.code ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Sheet>
  );
}

/** "Femenino" (individual), "Dobles femenino", "Dobles mixtos", "Equipos femenino". */
function medalsTitle({ modality, division }: CategoryView): string {
  if (modality === 'Dobles mixtos') return 'Dobles mixtos';
  return modality === 'Dobles' || modality === 'Equipos'
    ? `${modality} ${division.toLocaleLowerCase('es')}`
    : division;
}

/**
 * The tables of medals and of final positions: all the same width (two across the 190mm
 * printable, 8mm apart) and the same columns, so they line up from one row of tables to the
 * next.
 */
const SUMMARY_TABLE_MM = 91;
const SUMMARY_GAP_MM = 8;
/** `position`: "33 a 64" on one line (tight padding). */
const COLUMNS_MM = { place: 12, position: 14, bib: 11, league: 27 };
const mm = (value: number) => `${String(value)}mm`;
const summaryTable =
  'table-fixed border-collapse break-words [&_td]:px-1.5 [&_th]:px-1.5 [&_td]:align-middle';

/**
 * Who it is: the player (or team) and their league. A pair, one player per line, and its
 * league once ("AMAGÁ"; both only when they are of different leagues, "AMAGÁ / JERICÓ").
 */
function WhoCells({ participant, bib = false }: { participant: Participant; bib?: boolean }) {
  const pair = isPair(participant) ? participant.members : null;
  return (
    <>
      {bib && (
        <td className={`${cell} text-center`}>
          {pair
            ? pair.map((member) => <div key={member.id}>{member.bib}</div>)
            : participantBib(participant)}
        </td>
      )}
      <td className={cell}>
        {pair
          ? pair.map((member) => <div key={member.id}>{member.name}</div>)
          : participantName(participant)}
      </td>
      <td className={`${cell} text-center`}>{leagueOf(participant)}</td>
    </>
  );
}

/** The title row of a summary table ("FEMENINO", "DOBLES MIXTOS"…). */
function SummaryTitle({ competition, columns }: { competition: CategoryView; columns: number }) {
  return (
    <tr>
      <th colSpan={columns} className={`${head} text-center uppercase italic`}>
        {medalsTitle(competition)}
      </th>
    </tr>
  );
}

/** Medals of one competition (a division, or doubles), as in "MEDALLERÍA". */
function Medals({ competition }: { competition: CategoryView }) {
  const medals = podium(competition.ranking);
  return (
    <table className={`${summaryTable} text-[11px]`} style={{ width: mm(SUMMARY_TABLE_MM) }}>
      <colgroup>
        <col style={{ width: mm(COLUMNS_MM.place) }} />
        <col />
        <col style={{ width: mm(COLUMNS_MM.league) }} />
      </colgroup>
      <thead>
        <SummaryTitle competition={competition} columns={3} />
      </thead>
      <tbody>
        {medals.length === 0 ? (
          <tr>
            <td colSpan={3} className={`${cell} py-2 text-center text-neutral-600`}>
              En curso: aún no hay medallas.
            </td>
          </tr>
        ) : (
          medals.map((entry) => (
            <tr key={entry.player.id} className={entry.position === 1 ? 'font-bold' : ''}>
              <td className={`${cell} text-center italic`}>
                {medalLabel(entry.position, competition.division)}
              </td>
              <WhoCells participant={entry.player} />
            </tr>
          ))
        )}
      </tbody>
    </table>
  );
}

/** Final positions of one competition ("5 a 8", "9 a 16"…). */
function Positions({ competition }: { competition: CategoryView }) {
  const labels = positionLabels(competition);
  return (
    <table className={`${summaryTable} text-[10px]`} style={{ width: mm(SUMMARY_TABLE_MM) }}>
      <colgroup>
        <col style={{ width: mm(COLUMNS_MM.position) }} />
        <col style={{ width: mm(COLUMNS_MM.bib) }} />
        <col />
        <col style={{ width: mm(COLUMNS_MM.league) }} />
      </colgroup>
      <thead>
        <SummaryTitle competition={competition} columns={4} />
        <tr>
          <th className={head}>Pos.</th>
          <th className={head}>Nr.</th>
          <th className={`${head} text-left`}>Nombre</th>
          <th className={head}>Liga</th>
        </tr>
      </thead>
      <tbody>
        {competition.ranking ? (
          competition.ranking.map((entry) => (
            <tr key={entry.player.id}>
              <td className={`${cell} text-center whitespace-nowrap px-0.5!`}>
                {labels.get(entry.player.id)}
              </td>
              <WhoCells participant={entry.player} bib />
            </tr>
          ))
        ) : (
          <tr>
            <td colSpan={4} className={`${cell} py-2 text-center text-neutral-600`}>
              La clasificación aparece al terminar la competencia.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
}

/** Lines a table's entries take: a pair, two (one per player). */
function entryLines(entries: { player: Participant }[]): number {
  return Math.max(
    1,
    entries.reduce((sum, entry) => sum + (isPair(entry.player) ? 2 : 1), 0),
  );
}

/** About how tall a table is, in lines: its title (and header) and its entries. */
const medalLines = (competition: CategoryView) => 1 + entryLines(podium(competition.ranking));
const positionLines = (competition: CategoryView) => 2 + entryLines(competition.ranking ?? []);
/** The space between two tables of a column, in lines. */
const GAP_LINES = 1.5;

/**
 * The competitions in two columns that fill the page evenly: in the report's order
 * (Individual, Dobles, Equipos, women first; Dobles mixtos last), each table goes under the
 * column that is shorter so far (the left one when even). A long men's list leaves the next
 * tables on the left, under the women's. A single table is centered.
 */
function summaryColumns(
  competitions: CategoryView[],
  lines: (competition: CategoryView) => number,
): CategoryView[][] {
  const mixedDoublesLast = (competition: CategoryView) =>
    competition.modality === 'Dobles mixtos' ? 1 : 0;
  const ordered = competitions.toSorted((a, b) => mixedDoublesLast(a) - mixedDoublesLast(b));
  const columns: CategoryView[][] = [[], []];
  const heights = [0, 0];
  for (const competition of ordered) {
    const shorter = (heights[1] ?? 0) < (heights[0] ?? 0) ? 1 : 0;
    columns[shorter]?.push(competition);
    heights[shorter] = (heights[shorter] ?? 0) + lines(competition) + GAP_LINES;
  }
  return columns.filter((column) => column.length > 0);
}

/** The competitions' tables in two balanced columns, every table the same width. */
function SummaryRows({
  competitions,
  table: Table,
  lines,
}: {
  competitions: CategoryView[];
  table: (props: { competition: CategoryView }) => React.ReactNode;
  lines: (competition: CategoryView) => number;
}) {
  return (
    <div className="flex items-start justify-center" style={{ gap: mm(SUMMARY_GAP_MM) }}>
      {summaryColumns(competitions, lines).map((column) => (
        <div key={column[0]?.name} className="flex flex-col gap-5">
          {column.map((competition) => (
            <Table key={competition.name} competition={competition} />
          ))}
        </div>
      ))}
    </div>
  );
}

/**
 * One category: a page with its medals and another with its final positions, of every
 * competition (doubles, mixed doubles and teams included), in two balanced columns on each.
 */
function CategorySummary({
  category,
  competitions,
}: {
  category: string;
  competitions: CategoryView[];
}) {
  return (
    <>
      <Sheet>
        <h2 className="mb-1 text-center text-2xl font-bold uppercase">{category}</h2>
        <h3 className="mb-3 border border-black py-0.5 text-center text-sm font-bold">
          MEDALLERÍA
        </h3>
        <SummaryRows competitions={competitions} table={Medals} lines={medalLines} />
      </Sheet>
      <Sheet>
        <h2 className="mb-1 text-center text-2xl font-bold uppercase">{category}</h2>
        <h3 className="mb-3 border border-black py-0.5 text-center text-sm font-bold">
          POSICIONES FINALES
        </h3>
        <SummaryRows competitions={competitions} table={Positions} lines={positionLines} />
      </Sheet>
    </>
  );
}

/**
 * Column widths (mm) of the group tables of one competition, the same for all its groups so
 * every row and column lines up from one group to the next. The results columns narrow for
 * groups of 5–6 to leave room for the name. Total: 151mm (190mm printable − order of play).
 */
interface GroupColumns {
  /** Players of the largest group: smaller groups are filled up with BYE rows to this size. */
  size: number;
  result: number;
  name: number;
}
const FIXED_COLUMNS_MM = { number: 5, bib: 8, league: 18, tie: 10, points: 9, position: 9 };
const GROUP_TABLE_MM = 151;
/** Narrowest the name column gets: big groups («Todos contra todos») narrow the results. */
const MIN_NAME_MM = 30;
function groupColumns(groups: GroupView[]): GroupColumns {
  const largest = Math.max(...groups.map((group) => group.players.length));
  const room = GROUP_TABLE_MM - MIN_NAME_MM - 59; // 59: the fixed columns
  const result = largest <= 4 ? 15 : Math.min(12, Math.floor(room / largest));
  const fixed = Object.values(FIXED_COLUMNS_MM).reduce((sum, width) => sum + width, 0);
  return { size: largest, result, name: GROUP_TABLE_MM - fixed - result * largest };
}

const TIE_LABEL: Record<TieDetail['decidedBy'], string> = {
  matchPoints: 'puntos entre los empatados',
  sets: 'sets ganados/perdidos entre los empatados',
  subSets: 'sets de los partidos entre los empatados',
  points: 'puntos ganados/perdidos entre los empatados',
  draw: 'definido por sorteo',
  unresolved: 'sin resolver (pendiente de sorteo)',
};

/** What a tie was compared by: points, sets of the matches (Equipos) or sets. */
function tieRatio(decidedBy: TieDetail['decidedBy'], stats: TieStats): [number, number] {
  if (decidedBy === 'points') return [stats.pointsWon, stats.pointsLost];
  if (decidedBy === 'subSets') return [stats.subSetsWon, stats.subSetsLost];
  return [stats.setsWon, stats.setsLost];
}

/** How a tie was broken: "Empate a 5 pts · sets…: 51 (5/3), 52 (3/4)". */
function tieText(tie: TieDetail): string {
  const detail = tie.players
    .map((stats) => {
      const [won, lost] = tieRatio(tie.decidedBy, stats);
      const who = participantBib(stats.row.player) || participantName(stats.row.player);
      return `${who} (${String(won)}/${String(lost)})`;
    })
    .join(', ');
  return `Empate a ${String(tie.points)} pts · ${TIE_LABEL[tie.decidedBy]}: ${detail}`;
}

/** Header colors by division, as in the federation's books (women pink, men light blue). */
function headerTone(division: CategoryView['division']): string {
  if (division === 'Femenino') return 'bg-[#f2dcdb]';
  if (division === 'Masculino') return 'bg-[#c5d9f1]';
  return 'bg-neutral-200';
}

/** "1,67" (ratio with a comma, as on the sheets); "∞" when nothing was lost. */
const ratioText = (won: number, lost: number) =>
  lost === 0 ? '∞' : (won / lost).toFixed(2).replace('.', ',');

/** Tie-break shown next to a tied player: what decided it, as "5/3" over "1,67". */
function tieCell(group: GroupView, playerId: string): { top: string; bottom: string } | null {
  for (const tie of group.table.ties) {
    const stats = tie.players.find((entry) => entry.row.player.id === playerId);
    if (!stats || tie.decidedBy === 'matchPoints') continue;
    const [won, lost] = tieRatio(tie.decidedBy, stats);
    return { top: `${String(won)}/${String(lost)}`, bottom: ratioText(won, lost) };
  }
  return null;
}

/**
 * A group as on the federation's sheets: its matches in order of play (with day, time and
 * table to fill in) and the table with every result from each player's side, the tie-break
 * when there is one, points and positions.
 */
function GroupResults({
  title,
  group,
  tone,
  columns,
}: {
  title: string;
  group: GroupView;
  tone: string;
  columns: GroupColumns;
}) {
  // Every group as big as the largest one: the missing places are BYE rows (and columns).
  const size = columns.size;
  const positions = Array.from({ length: size }, (_, index) => index);
  const mm = (width: number) => ({ width: `${String(width)}mm` });
  const tableWidth =
    Object.values(FIXED_COLUMNS_MM).reduce((sum, width) => sum + width, 0) +
    columns.name +
    columns.result * size;
  const rowOf = (index: number) => group.table.rows.find((row) => row.number === index + 1);
  const ties = group.table.ties.filter(
    (tie) => tie.decidedBy === 'draw' || tie.decidedBy === 'unresolved',
  );
  return (
    <div className="break-inside-avoid">
      <div className="flex items-start gap-1">
        {/* Order of play, with the day, time and table scheduled (blank to fill in otherwise). */}
        <table className="w-[38mm] shrink-0 border-collapse text-[8px]">
          <thead>
            <tr>
              {['Partido', 'Día', 'Hora', 'Mesa'].map((label) => (
                <th key={label} className={`${cell} ${tone} font-semibold`}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {group.matches.map((match) => (
              <tr key={match.index} className="h-[4.2mm]">
                <td className={`${cell} text-center font-bold text-red-700`}>
                  {match.players[0] + 1}-{match.players[1] + 1}
                </td>
                <td className={`${cell} text-center`}>
                  {match.schedule?.date ? shortDayText(match.schedule.date) : ''}
                </td>
                <td className={`${cell} text-center`}>{match.schedule?.time ?? ''}</td>
                <td className={`${cell} text-center`}>{match.schedule?.table ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Fixed layout: the same widths in every group (a bigger group only adds columns). */}
        <table className="table-fixed border-collapse text-[9px]" style={mm(tableWidth)}>
          <colgroup>
            <col style={mm(FIXED_COLUMNS_MM.number)} />
            <col style={mm(FIXED_COLUMNS_MM.bib)} />
            <col style={mm(columns.name)} />
            <col style={mm(FIXED_COLUMNS_MM.league)} />
            {positions.map((position) => (
              <col key={position} style={mm(columns.result)} />
            ))}
            <col style={mm(FIXED_COLUMNS_MM.tie)} />
            <col style={mm(FIXED_COLUMNS_MM.points)} />
            <col style={mm(FIXED_COLUMNS_MM.position)} />
          </colgroup>
          <thead>
            <tr>
              <th
                colSpan={4}
                className={`${cell} ${tone} truncate text-center font-bold uppercase`}
              >
                {title} - Grupo {group.name}
              </th>
              {positions.map((position) => (
                <th key={position} className={`${cell} ${tone} text-center`}>
                  {position + 1}
                </th>
              ))}
              <th className={`${cell} ${tone}`} />
              <th className={`${cell} ${tone} text-center`}>Pts.</th>
              <th className={`${cell} ${tone} text-center`}>Pos.</th>
            </tr>
          </thead>
          <tbody>
            {group.players.map((player, row) => {
              const standing = rowOf(row);
              const tie = tieCell(group, player.id);
              return (
                <tr key={player.id} className="h-[8mm]">
                  <td className={`${cell} text-center font-bold`}>{row + 1}</td>
                  <td className={`${cell} text-center font-bold text-blue-700`}>
                    {participantBib(player)}
                  </td>
                  <td className={`${cell} leading-tight font-bold`}>{participantName(player)}</td>
                  <td
                    className={`${cell} truncate text-center text-[8px]`}
                    title={participantDelegation(player)}
                  >
                    {leagueOf(player)}
                  </td>
                  {Array.from({ length: size }, (_, column) => {
                    if (column === row) {
                      return <td key={column} className={`${cell} bg-neutral-300`} />;
                    }
                    const found = groupMatch(group.matches, row, column);
                    const score = found ? scoreText(found.match, found.side) : '';
                    const sets = found ? found.match.notation[found.side] : '';
                    return (
                      <td key={column} className={`${cell} text-center leading-none`}>
                        <span className="block font-bold">{score}</span>
                        {score && sets && (
                          <span className="block text-[6.5px] text-red-700">
                            {found?.match.summary.walkover ? '0, 0, 0' : sets}
                          </span>
                        )}
                      </td>
                    );
                  })}
                  <td className={`${cell} text-center leading-none`}>
                    {tie && (
                      <>
                        <span className="block text-[8px] font-bold">{tie.top}</span>
                        <span className="block text-[6.5px]">{tie.bottom}</span>
                      </>
                    )}
                  </td>
                  <td className={`${cell} text-center text-[11px]`}>
                    {standing && standing.played > 0 ? standing.points : ''}
                  </td>
                  <td className={`${cell} text-center text-[11px] font-bold`}>
                    {standing && group.complete ? standing.position : ''}
                  </td>
                </tr>
              );
            })}
            {/* The places this group doesn't fill, as on the federation's sheets. */}
            {positions.slice(group.players.length).map((row) => (
              <tr key={`bye-${String(row)}`} className="h-[8mm]">
                <td className={`${cell} text-center font-bold`}>{row + 1}</td>
                <td className={`${cell} text-center font-bold text-blue-700`}>X</td>
                <td className={`${cell} font-bold`}>BYE</td>
                <td className={`${cell} text-center text-[8px]`}>0</td>
                {positions.map((column) => (
                  <td
                    key={column}
                    className={`${cell} ${column === row ? 'bg-neutral-300' : ''}`}
                  />
                ))}
                <td className={cell} />
                <td className={cell} />
                <td className={cell} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {ties.map((tie) => (
        <p key={tie.points} className="mt-0.5 text-right text-[7.5px] text-neutral-700">
          {tieText(tie)}
        </p>
      ))}
    </div>
  );
}

/** Every group of a competition, on as many pages as they need. */
function Groups({
  competition,
  qualifiers,
  roundRobin,
}: {
  competition: CategoryView;
  qualifiers: number;
  /** «Todos contra todos»: one group with everyone, its table every player's place. */
  roundRobin: boolean;
}) {
  const groups = competition.groupStage?.groups ?? [];
  if (groups.length === 0) return null;
  const title = competitionTitle(competition);
  const tone = headerTone(competition.division);
  const columns = groupColumns(groups);
  return (
    <Sheet>
      <h2 className="text-center text-base font-bold">{title}</h2>
      <p className="mb-3 text-center text-[10px] uppercase">
        {competition.groupRounds
          ? 'Grupos sucesivos: clasifican dos (2) de cada grupo a la ronda siguiente, hasta el grupo final'
          : roundRobin
            ? 'Todos contra todos: la tabla da el puesto de cada jugador'
            : competition.singleGroup
              ? 'Grupo único: la tabla es el resultado final'
              : `Clasifican ${qualifiers === 1 ? 'uno (1)' : 'dos (2)'} de cada grupo`}
      </p>
      <div className="flex flex-col gap-4">
        {groups.map((group) => (
          <GroupResults
            key={group.name}
            title={title}
            group={group}
            tone={tone}
            columns={columns}
          />
        ))}
      </div>
    </Sheet>
  );
}

export function ReportPage() {
  const { data } = useOutletContext<Tournament>();
  const categories = reportCategories(data);
  // "Guardar como PDF" names the file after the tab's title: libro-resultados-<tournament>
  // (without the characters a file name can't have). Printed from the hidden frame
  // (printInPage), the tab is the page holding it: its title changes too, and printInPage
  // gives it back after printing.
  useEffect(() => {
    const title = `libro-resultados-${data.name.replace(/[\\/:*?"<>|]+/g, ' ').trim()}`;
    const documents = window.parent === window ? [document] : [document, window.parent.document];
    const previous = documents.map((page) => page.title);
    for (const page of documents) page.title = title;
    return () => {
      documents.forEach((page, index) => {
        page.title = previous[index] ?? page.title;
      });
    };
  }, [data.name]);
  return (
    <>
      <Cover data={data} />
      <Leagues data={data} />
      {/* Fragments, not wrappers: every sheet stays a sibling, so each starts a new page. */}
      {categories.map(({ category, competitions }) => (
        <Fragment key={category}>
          <CategorySummary category={category} competitions={competitions} />
          {competitions.map((competition) => (
            <Fragment key={competition.name}>
              <Groups
                competition={competition}
                qualifiers={data.settings.qualifiersPerGroup}
                roundRobin={playsRoundRobin(data.settings.format, competition)}
              />
              {competition.knockout && (
                <BracketSheets
                  view={{ name: data.name, category: competitionTitle(competition) }}
                  knockout={competition.knockout}
                />
              )}
            </Fragment>
          ))}
        </Fragment>
      ))}
    </>
  );
}
