import { ChevronDown, LayoutGrid, Network } from 'lucide-react';
import { useEffect } from 'react';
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
import { matchPath, scrollToSpot } from '../../features/portal/links.ts';
import { LiveMark, PortalEmpty, SideName } from '../../features/portal/PortalParts.tsx';
import { useCompetition, usePortal } from '../../features/portal/usePortal.ts';

/**
 * A match of a group: both sides, the score (or "vs"), and its sets, schedule or table on air.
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
        className="flex flex-col gap-1.5 px-4 py-3 transition-colors hover:bg-court-bg focus-visible:bg-court-bg"
      >
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-sm">
          <span className="min-w-0">
            <SideName {...first} strong={winner === 0} muted={winner === 1} />
          </span>
          <span
            className={`rounded-md px-2 py-0.5 font-poster text-lg leading-none tabular-nums ${
              summary.started ? 'bg-court-deep text-white' : 'text-court-muted'
            }`}
          >
            {summary.started ? `${String(summary.sets[0])}–${String(summary.sets[1])}` : 'vs'}
          </span>
          <span className="flex min-w-0 justify-end text-right">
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
 * A group: its table (the ones going on above the dashed line, green once the group is over)
 * and its matches, folded away until asked for. The group opened by a link is marked, with its
 * matches shown.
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
  return (
    <article
      data-spot={`grupo-${String(groupIndex)}`}
      className={`flex flex-col overflow-hidden rounded-2xl border bg-court-surface ${
        opened ? 'border-court-ball ring-2 ring-court-ball/40' : 'border-court-line'
      }`}
    >
      <header className="flex items-center justify-between gap-2 px-4 pt-4 pb-3">
        <h3 className="font-poster text-2xl tracking-wide text-court-deep uppercase">
          Grupo {group.name}
        </h3>
        {playing > 0 ? (
          <LiveMark />
        ) : (
          <span
            className={`text-xs font-semibold ${group.complete ? 'text-court-win' : 'text-court-muted'}`}
          >
            {group.complete
              ? 'Terminado'
              : `${String(group.finished)} de ${String(group.total)} partidos`}
          </span>
        )}
      </header>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-court-muted">
            <th scope="col" className="w-13 py-1.5 pl-4 text-left font-medium">
              #
            </th>
            <th scope="col" className="py-1.5 text-left font-medium">
              {competition.modality === 'Equipos' ? 'Equipo' : 'Jugador'}
            </th>
            <th scope="col" className="w-9 py-1.5 text-center font-medium" title="Partidos jugados">
              PJ
            </th>
            <th scope="col" className="w-9 py-1.5 text-center font-medium" title="Ganados">
              G
            </th>
            <th scope="col" className="w-9 py-1.5 text-center font-medium" title="Perdidos">
              P
            </th>
            <th scope="col" className="w-12 py-1.5 pr-4 text-center font-medium" title="Puntos">
              Pts
            </th>
          </tr>
        </thead>
        <tbody>
          {group.table.rows.map((row, index) => {
            const goesOn = cut > 0 && row.position <= cut;
            const side = sideOf(row.player);
            return (
              <tr
                key={row.player.id}
                className={`border-t border-court-line ${goesOn && decided ? 'bg-court-win-soft' : ''} ${
                  cut > 0 && index === cut - 1 && index < group.table.rows.length - 1
                    ? 'border-b-2 border-b-court-win/50 border-dashed'
                    : ''
                }`}
              >
                <td className="py-2.5 pl-4">
                  <span
                    className={`grid size-6 place-items-center rounded-full text-xs font-semibold ${
                      goesOn && decided ? 'bg-court-win text-white' : 'bg-court-bg text-court-ink'
                    }`}
                  >
                    {row.position}
                  </span>
                </td>
                <td className="max-w-0 py-2.5 pr-2">
                  <SideName {...side} strong={goesOn && decided} />
                </td>
                <td className="py-2.5 text-center tabular-nums">{row.played}</td>
                <td className="py-2.5 text-center tabular-nums">{row.won}</td>
                <td className="py-2.5 text-center tabular-nums">{row.lost}</td>
                <td className="py-2.5 pr-4 text-center font-semibold tabular-nums">{row.points}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <details open={opened || undefined} className="group/matches border-t border-court-line">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold text-court-blue hover:bg-court-bg [&::-webkit-details-marker]:hidden">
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
 * Grupos of a tournament's public page: the competition chosen, and each of its groups with
 * its table and matches (by rounds in «Grupos sucesivos»). Doubles (and teams sent straight to
 * the bracket) have no groups: they point to the bracket. A link to a group (`?g=`) scrolls to
 * it, marked and with its matches open.
 */
export function PortalGroupsPage() {
  const portal = usePortal();
  const { competition, choose } = useCompetition(portal);
  const [params] = useSearchParams();
  const wanted = params.get('g');
  const opened = wanted === null ? null : Number(wanted);
  const competitionName = competition?.name;
  useEffect(() => {
    if (opened !== null && competitionName !== undefined) scrollToSpot(`grupo-${String(opened)}`);
  }, [opened, competitionName]);
  if (!competition) {
    return <PortalEmpty icon={LayoutGrid} title="Todavía no hay competencias" />;
  }

  const stage = competition.groupStage;
  const rounds = competition.groupRounds?.rounds;
  const cutOf = (final: boolean) => {
    if (competition.singleGroup || final) return 0;
    return rounds ? 2 : portal.data.settings.qualifiersPerGroup;
  };
  const cards = (first: number, count: number, cut: number) => (
    <div className="grid items-start gap-4 lg:grid-cols-2">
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
    </div>
  );

  let body;
  if (isDirectKnockout(competition) || competition.direct) {
    body = (
      <PortalEmpty
        icon={Network}
        title="Esta competencia no tiene grupos"
        text={
          competition.modality === 'Equipos'
            ? 'Los equipos juegan directo en las llaves.'
            : 'Las parejas juegan directo en las llaves.'
        }
      >
        <Link
          to={{
            pathname: `${publicPath(portal.code)}/llaves`,
            search: `?c=${encodeURIComponent(competition.name)}`,
          }}
          className="rounded-full bg-court-blue px-4 py-2 text-sm font-semibold text-white hover:bg-court-deep"
        >
          Ver las llaves
        </Link>
      </PortalEmpty>
    );
  } else if (!stage) {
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
            {cards(round.first, round.count, cutOf(round.final))}
          </section>
        ))}
      </div>
    );
  } else {
    body = cards(0, stage.groups.length, cutOf(false));
  }

  return (
    <div className="flex flex-col gap-5">
      <CompetitionBar competitions={portal.competitions} current={competition} onChoose={choose} />
      {body}
    </div>
  );
}
