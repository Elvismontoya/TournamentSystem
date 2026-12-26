import { ChevronDown, LayoutGrid, Network } from 'lucide-react';
import { useEffect, useId } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { publicPath } from '../../api/public.ts';
import {
  isDirectKnockout,
  type CategoryView,
  type GroupView,
  type MatchView,
  type Participant,
} from '../../api/types.ts';
import { CompetitionBar } from '../../features/portal/CompetitionBar.tsx';
import { scheduleText, setsText, sideOf } from '../../features/portal/format.ts';
import { growInto, MATCH_HERO } from '../../features/portal/heroTransition.ts';
import { matchPath, scrollToSpot } from '../../features/portal/links.ts';
import { CardMarks, LiveMark, PortalEmpty, SideName } from '../../features/portal/PortalParts.tsx';
import { PrintDrawLinks } from '../../features/portal/PrintDrawLinks.tsx';
import { useCompetition, usePortal } from '../../features/portal/usePortal.ts';

/**
 * A match of a group: both sides (with their cards), the score (or "vs"), and its sets,
 * schedule or table on air.
 * It opens the match's own page.
 */
function MatchLine({
  a,
  b,
  match,
  to,
  table,
}: {
  a: Participant;
  b: Participant;
  match: MatchView;
  /** The match's page. */
  to: string;
  /** The table it is being played on, if it is. */
  table: number | undefined;
}) {
  const first = sideOf(a);
  const second = sideOf(b);
  const { summary } = match;
  const winner = summary.finished ? summary.winner : null;
  const detail = setsText(match.result, summary) ?? scheduleText(match.schedule) ?? 'Por jugar';
  return (
    <li>
      <Link
        to={to}
        viewTransition
        onClick={growInto(MATCH_HERO)}
        className="flex flex-col gap-1.5 px-4 py-3 transition-colors hover:bg-court-raise active:bg-court-raise focus-visible:bg-court-raise"
      >
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-sm">
          <span className="flex min-w-0 items-center gap-1.5">
            <SideName {...first} strong={winner === 0} muted={winner === 1} />
            <CardMarks cards={match.cards[0].map(({ card }) => card)} />
          </span>
          <span
            className={`rounded-md px-2 py-0.5 font-poster text-lg leading-none tabular-nums ${
              summary.started ? 'bg-court-raise text-court-ink' : 'text-court-muted'
            }`}
          >
            {summary.started ? `${String(summary.sets[0])}–${String(summary.sets[1])}` : 'vs'}
          </span>
          <span className="flex min-w-0 items-center justify-end gap-1.5 text-right">
            <CardMarks cards={match.cards[1].map(({ card }) => card)} />
            <SideName {...second} strong={winner === 1} muted={winner === 0} />
          </span>
        </div>
        <div className="flex justify-center text-xs text-court-muted">
          {table === undefined ? detail : <LiveMark text={`En vivo · Mesa ${String(table)}`} />}
        </div>
      </Link>
    </li>
  );
}

/**
 * A side's last results in its group (up to 5, the latest at the right), as small squares: G
 * green (won), P red (lost); none before its first match is over.
 */
function Form({ group, player }: { group: GroupView; player: string }) {
  const position = group.players.findIndex((entry) => entry.id === player);
  const results = group.matches
    .filter((match) => match.summary.finished && match.players.includes(position))
    .toSorted((a, b) => a.index - b.index)
    .slice(-5)
    .map((match) => match.summary.winner === match.players.indexOf(position));
  if (results.length === 0) return <span className="text-court-muted">–</span>;
  return (
    <span
      className="inline-flex gap-0.5"
      aria-label={results.map((won) => (won ? 'Ganó' : 'Perdió')).join(', ')}
    >
      {results.map((won, index) => (
        <span
          key={index}
          aria-hidden="true"
          className={`grid size-5 place-items-center rounded-[4px] text-xs font-bold text-white ${
            won ? 'bg-court-win' : 'bg-red-600'
          }`}
        >
          {won ? 'G' : 'P'}
        </span>
      ))}
    </span>
  );
}

/** The most sides a group can have for its table to cross each one with every other. */
const CROSS_MAX = 5;

/**
 * One cell of the crossed table: how the row's side did against the column's (its own sets
 * first), the time while it is to be played, in blue while on air; dark against itself. It
 * opens that match.
 */
function CrossCell({
  group,
  row,
  column,
  pathOf,
  liveOf,
}: {
  group: GroupView;
  /** The row's side and the column's (ids). */
  row: string;
  column: string;
  /** A match's page and whether it is on air, by its place in the group's matches. */
  pathOf: (matchIndex: number) => string;
  liveOf: (matchIndex: number) => boolean;
}) {
  if (row === column) {
    return <td aria-hidden="true" className="hidden bg-court-bg/70 lg:table-cell" />;
  }
  const me = group.players.findIndex((player) => player.id === row);
  const them = group.players.findIndex((player) => player.id === column);
  const index = group.matches.findIndex(
    (match) => match.players.includes(me) && match.players.includes(them),
  );
  const match = group.matches.at(index);
  if (index < 0 || !match) return <td className="hidden lg:table-cell" />;
  const { summary } = match;
  const mine = match.players.indexOf(me);
  const theirs = mine === 0 ? 1 : 0;
  const live = liveOf(index);
  const won = summary.finished && summary.winner === mine;
  let content: string;
  if (summary.walkover) content = 'W.O.';
  else if (summary.started || live) {
    content = `${String(summary.sets[mine])}–${String(summary.sets[theirs])}`;
  } else content = match.schedule?.time ?? '–';
  const tone = live
    ? 'bg-court-blue font-semibold text-white'
    : won
      ? 'font-semibold text-court-ink'
      : summary.started
        ? 'text-court-muted'
        : 'text-xs text-court-muted';
  return (
    <td className={`hidden p-0 text-center tabular-nums lg:table-cell ${tone}`}>
      <Link
        to={pathOf(index)}
        viewTransition
        onClick={growInto(MATCH_HERO)}
        className={`block px-1 py-3.5 transition-colors ${live ? 'hover:bg-court-deep' : 'hover:bg-court-blue/10'}`}
      >
        {live && <span className="sr-only">En vivo: </span>}
        {content}
      </Link>
    </td>
  );
}

/**
 * A group: its table (the ones going on marked by a strip at the left, blue while it is played
 * and green once the group is over) and its matches, folded away until asked for. Up to five
 * sides (not in «Todos contra todos»), from a laptop up the table crosses them: each one's
 * result against every other, by their place in the table; bigger groups keep won, lost and
 * each side's last results. The group opened by a link is marked, with its matches shown.
 */
function GroupCard({
  code,
  group,
  groupIndex,
  competition,
  cut,
  liveTables,
  opened,
}: {
  code: string;
  group: GroupView;
  groupIndex: number;
  competition: CategoryView;
  /** How many go on to the next stage (0: none, the table is the result). */
  cut: number;
  liveTables: Map<string, number>;
  /** A link opened it (`?g=`). */
  opened: boolean;
}) {
  const decided = group.complete && !group.qualificationPending;
  const keyOf = (matchIndex: number) =>
    `${competition.name}|g|${String(groupIndex)}|${String(matchIndex)}`;
  const playing = group.matches.filter((_, index) => liveTables.has(keyOf(index))).length;
  const rows = group.table.rows;
  const crossed = !competition.singleGroup && rows.length <= CROSS_MAX;
  const head = 'py-1.5 text-center font-medium';
  return (
    <article
      data-spot={`grupo-${String(groupIndex)}`}
      className={`flex flex-col overflow-hidden rounded-2xl border ${
        opened ? 'border-court-ball bg-court-surface ring-2 ring-court-ball/40' : 'court-card'
      }`}
    >
      <header className="flex items-center justify-between gap-2 px-4 pt-4 pb-3">
        <h3 className="font-poster text-2xl tracking-normal text-court-ink uppercase">
          Grupo {group.name}
        </h3>
        {playing > 0 ? (
          <LiveMark />
        ) : (
          <span
            className={`text-xs font-semibold ${group.complete ? 'text-court-win-text' : 'text-court-muted'}`}
          >
            {group.complete
              ? 'Terminado'
              : `${String(group.finished)} de ${String(group.total)} partidos`}
          </span>
        )}
      </header>
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-court-raise/60 text-xs text-court-muted">
            <th scope="col" className="w-12 py-1.5 pl-4 text-left font-medium">
              N.º
            </th>
            <th scope="col" className="py-1.5 text-left font-medium">
              {competition.modality === 'Equipos' ? 'Equipo' : 'Jugador'}
            </th>
            {crossed &&
              rows.map((row) => (
                <th
                  key={row.player.id}
                  scope="col"
                  className={`hidden w-14 lg:table-cell ${head}`}
                  title={`Contra ${sideOf(row.player).name}`}
                >
                  vs. {row.position}
                </th>
              ))}
            <th scope="col" className={`w-9 ${head}`} title="Partidos jugados">
              PJ
            </th>
            {!crossed && (
              <>
                <th scope="col" className={`hidden w-9 sm:table-cell ${head}`} title="Ganados">
                  G
                </th>
                <th scope="col" className={`hidden w-9 sm:table-cell ${head}`} title="Perdidos">
                  P
                </th>
              </>
            )}
            <th
              scope="col"
              className={`w-12 ${head}`}
              title={
                competition.modality === 'Equipos'
                  ? 'Partidos ganados y perdidos'
                  : 'Sets ganados y perdidos'
              }
            >
              Sets
            </th>
            <th scope="col" className={`w-11 ${head} ${crossed ? 'pr-4' : ''}`} title="Puntos">
              Pts
            </th>
            {!crossed && (
              <th
                scope="col"
                className="hidden w-28 py-1.5 pr-4 text-left font-medium sm:table-cell"
                title="Últimos resultados"
              >
                Forma
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const goesOn = cut > 0 && row.position <= cut;
            const side = sideOf(row.player);
            return (
              <tr
                key={row.player.id}
                className={`border-t border-court-line transition-colors hover:bg-court-raise/50 ${
                  goesOn && decided ? 'bg-court-win-soft/60' : ''
                }`}
              >
                <td
                  className={`py-2.5 pl-4 ${
                    goesOn
                      ? decided
                        ? 'shadow-[inset_3px_0_0_var(--color-court-win-text)]'
                        : 'shadow-[inset_3px_0_0_var(--color-court-blue)]'
                      : ''
                  }`}
                >
                  <span
                    className={`grid size-6 place-items-center rounded-md text-xs font-semibold ${
                      goesOn && decided
                        ? 'bg-court-win text-white'
                        : 'bg-court-raise text-court-ink'
                    }`}
                  >
                    {row.position}
                  </span>
                </td>
                <td className="max-w-0 py-2.5 pr-2">
                  <SideName {...side} strong={goesOn && decided} stacked />
                </td>
                {crossed &&
                  rows.map((column) => (
                    <CrossCell
                      key={column.player.id}
                      group={group}
                      row={row.player.id}
                      column={column.player.id}
                      pathOf={(index) => matchPath(code, keyOf(index))}
                      liveOf={(index) => liveTables.has(keyOf(index))}
                    />
                  ))}
                <td className="py-2.5 text-center tabular-nums">{row.played}</td>
                {!crossed && (
                  <>
                    <td className="hidden py-2.5 text-center tabular-nums sm:table-cell">
                      {row.won}
                    </td>
                    <td className="hidden py-2.5 text-center tabular-nums sm:table-cell">
                      {row.lost}
                    </td>
                  </>
                )}
                <td className="py-2.5 text-center whitespace-nowrap text-court-muted tabular-nums">
                  {row.setsFor}–{row.setsAgainst}
                </td>
                <td
                  className={`py-2.5 text-center font-poster text-base tabular-nums text-court-ink ${
                    crossed ? 'pr-4' : ''
                  }`}
                >
                  {row.points}
                </td>
                {!crossed && (
                  <td className="hidden py-2.5 pr-4 sm:table-cell">
                    <Form group={group} player={row.player.id} />
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      <details open={opened || undefined} className="group/matches border-t border-court-line">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold text-court-accent hover:bg-court-raise active:bg-court-raise [&::-webkit-details-marker]:hidden">
          Partidos ({group.finished}/{group.total})
          <ChevronDown
            className="size-4 transition-transform group-open/matches:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <ul className="divide-y divide-court-line border-t border-court-line">
          {group.matches.map((match, index) => {
            const a = group.players.at(match.players[0]);
            const b = group.players.at(match.players[1]);
            if (!a || !b) return null;
            return (
              <MatchLine
                key={index}
                a={a}
                b={b}
                match={match}
                to={matchPath(code, keyOf(index))}
                table={liveTables.get(keyOf(index))}
              />
            );
          })}
        </ul>
      </details>
    </article>
  );
}

/**
 * Who goes on from these groups (`cut` of each: 1 or 2), group by group: their name once the
 * group decided it, «Por definir» before, «Falta el desempate» when a tie no criterion broke
 * straddles the cut. `next`: where they go.
 */
function QualifiersPanel({
  groups,
  cut,
  next,
}: {
  groups: GroupView[];
  cut: number;
  next: string;
}) {
  const title = useId();
  const places = groups.flatMap((group) =>
    Array.from({ length: cut }, (_, place) => ({ group, place })),
  );
  return (
    <section
      aria-labelledby={title}
      className="flex flex-col overflow-hidden court-card rounded-2xl border"
    >
      <header className="px-4 pt-4 pb-3">
        <h3 id={title} className="font-display text-lg font-semibold text-court-ink">
          Clasifican {next}
        </h3>
        <p className="text-sm text-court-muted">
          {cut === 1 ? 'El primero de cada grupo.' : 'Los dos primeros de cada grupo.'}
        </p>
      </header>
      <ul className="divide-y divide-court-line border-t border-court-line">
        {places.map(({ group, place }) => {
          const who = group.qualifiers.at(place) ?? null;
          const named = who ? sideOf(who) : null;
          return (
            <li
              key={`${group.name}-${String(place)}`}
              className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
            >
              <span className="shrink-0 text-court-muted">
                {place + 1}.º Grupo {group.name}
              </span>
              {named ? (
                <span className="min-w-0 truncate text-right font-semibold text-court-ink">
                  {named.name}
                  {named.code && (
                    <span className="ml-1.5 text-xs font-normal text-court-muted">
                      {named.code}
                    </span>
                  )}
                </span>
              ) : (
                <span className="text-right text-court-muted">
                  {group.qualificationPending ? 'Falta el desempate' : 'Por definir'}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * Grupos of a tournament's public page: the competition chosen, and each of its groups with
 * its table and matches (by rounds in «Grupos sucesivos»). Doubles (and teams sent straight to
 * the bracket) have no groups: they aren't offered here. A link to a group (`?g=`) scrolls to
 * it, marked and with its matches open.
 */
export function PortalGroupsPage() {
  const portal = usePortal();
  const { competition, competitions, choose } = useCompetition(
    portal,
    (entry) => !isDirectKnockout(entry) && !entry.direct,
  );
  const [params] = useSearchParams();
  const wanted = params.get('g');
  const opened = wanted === null ? null : Number(wanted);
  const competitionName = competition?.name;
  useEffect(() => {
    if (opened !== null && competitionName !== undefined) scrollToSpot(`grupo-${String(opened)}`);
  }, [opened, competitionName]);
  if (!competition) {
    if (portal.competitions.length === 0) {
      return <PortalEmpty icon={LayoutGrid} title="Todavía no hay competencias" />;
    }
    return (
      <PortalEmpty
        icon={Network}
        title="Este torneo no tiene grupos"
        text="Sus competencias se juegan directo en las llaves."
      >
        <Link
          to={`${publicPath(portal.code)}/llaves`}
          className="rounded-full bg-court-blue px-4 py-2 text-sm font-semibold text-white hover:bg-court-blue/85 transition active:scale-[0.97]"
        >
          Ver las llaves
        </Link>
      </PortalEmpty>
    );
  }

  const stage = competition.groupStage;
  const rounds = competition.groupRounds?.rounds;
  const cutOf = (final: boolean) => {
    if (competition.singleGroup || final) return 0;
    return rounds ? 2 : portal.data.settings.qualifiersPerGroup;
  };
  // The groups in their own order (one on air isn't moved first: they'd jump on each update),
  // and after them who goes on from them (not when the table is the result).
  const cards = (first: number, count: number, cut: number, next: string) => (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      {stage?.groups.slice(first, first + count).map((group, offset) => (
        <GroupCard
          key={first + offset}
          code={portal.code}
          group={group}
          groupIndex={first + offset}
          competition={competition}
          cut={cut}
          liveTables={portal.liveTables}
          opened={opened === first + offset}
        />
      ))}
      {cut > 0 && stage && (
        <QualifiersPanel groups={stage.groups.slice(first, first + count)} cut={cut} next={next} />
      )}
    </div>
  );

  let body;
  if (!stage) {
    body = (
      <PortalEmpty
        icon={LayoutGrid}
        title="Los grupos todavía no se han sorteado"
        text="Cuando se sorteen, aquí verás cada grupo con su tabla y sus partidos."
      />
    );
  } else if (rounds) {
    body = (
      <div className="flex flex-col gap-8">
        {rounds.map((round) => (
          <section key={round.number} className="flex flex-col gap-3">
            <h2 className="font-display text-lg font-semibold">
              {round.final ? 'Grupo final' : round.name}
            </h2>
            {cards(round.first, round.count, cutOf(round.final), 'a la siguiente ronda')}
          </section>
        ))}
      </div>
    );
  } else {
    body = cards(0, stage.groups.length, cutOf(false), 'a las llaves');
  }

  return (
    <div className="flex flex-col gap-5">
      <CompetitionBar competitions={competitions} current={competition} onChoose={choose} />
      {stage && (
        <PrintDrawLinks
          code={portal.code}
          sheet="grupos"
          competition={competition.name}
          drawn={
            portal.data.categories.filter((entry) => (entry.groupStage?.groups.length ?? 0) > 0)
              .length
          }
        />
      )}
      {body}
    </div>
  );
}
