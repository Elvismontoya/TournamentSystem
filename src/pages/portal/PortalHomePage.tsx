import { ChevronRight, Trophy } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { publicPath } from '../../api/public.ts';
import type { CategoryView, PlayedModality } from '../../api/types.ts';
import { CATEGORIES, FREE_CATEGORY } from '../../constants/catalog.ts';
import { competitionLabel, sideOf } from '../../features/portal/format.ts';
import { HomeNext } from '../../features/portal/HomeNext.tsx';
import { HomePodium } from '../../features/portal/HomePodium.tsx';
import { HomeTables } from '../../features/portal/HomeTables.tsx';
import { byWhen, tournamentMatches, type PortalMatch } from '../../features/portal/matches.ts';
import { MatchList } from '../../features/portal/MatchList.tsx';
import { PortalEmpty, PortalSection } from '../../features/portal/PortalParts.tsx';
import { ROW_CARD, ROW_COLUMNS } from '../../features/portal/rowColumns.ts';
import { filterChip } from '../../features/portal/filterChip.ts';
import { useCenterChosen } from '../../features/portal/useCenterChosen.ts';
import { usePortal } from '../../features/portal/usePortal.ts';

/** "12 jugadores", "6 parejas", "4 equipos". */
function entrantsText(competition: CategoryView): string {
  const count = competition.registered;
  if (competition.modality === 'Equipos')
    return `${String(count)} ${count === 1 ? 'equipo' : 'equipos'}`;
  if (competition.modality === 'Individual') {
    return `${String(count)} ${count === 1 ? 'jugador' : 'jugadores'}`;
  }
  return `${String(count)} ${count === 1 ? 'pareja' : 'parejas'}`;
}

const MODALITIES: { modality: PlayedModality; title: string }[] = [
  { modality: 'Individual', title: 'Individual' },
  { modality: 'Dobles', title: 'Dobles' },
  { modality: 'Dobles mixtos', title: 'Dobles mixtos' },
  { modality: 'Equipos', title: 'Equipos' },
];

/** Where a competition is: its stage, and the tab that shows it. */
function stageOf(competition: CategoryView): { text: string; tab: 'grupos' | 'llaves' } {
  const { knockout, groupStage } = competition;
  if (competition.finished) {
    return { text: 'Terminada', tab: knockout ? 'llaves' : 'grupos' };
  }
  if (knockout) {
    const round = knockout.rounds.find((matches) =>
      matches.some((match) => match.playable && !match.summary.finished),
    );
    return { text: round?.[0] ? `Llaves · ${round[0].roundName}` : 'Llaves', tab: 'llaves' };
  }
  if (groupStage) {
    return {
      text: `Grupos · ${String(groupStage.played)} de ${String(groupStage.total)} partidos`,
      tab: 'grupos',
    };
  }
  return {
    text: competition.registered > 0 ? 'Sorteo pendiente' : 'Sin inscritos',
    tab: competition.direct ? 'llaves' : 'grupos',
  };
}

/** A competition's groups or bracket (the tab that shows where it is). */
const stageTarget = (code: string, competition: CategoryView) => ({
  pathname: `${publicPath(code)}/${stageOf(competition).tab}`,
  search: `?c=${encodeURIComponent(competition.name)}`,
});

/**
 * How old a category is, to find the tournament's top one (Libre counts as old as Mayores, just
 * under it: Mayores keeps the branches apart).
 */
function categoryAge(category: string): number {
  if (category === FREE_CATEGORY) {
    return CATEGORIES.findIndex((item) => item.name === 'Mayores') - 0.5;
  }
  return CATEGORIES.findIndex((item) => item.name === category);
}

/**
 * A competition on Inicio, in a plain list: its name, how many play it and where it is; once
 * over, its champion (the whole name, the trophy saying it is over). It opens its groups or its
 * bracket.
 */
function CompetitionRow({ code, competition }: { code: string; competition: CategoryView }) {
  const stage = stageOf(competition);
  const champion = competition.champion ? sideOf(competition.champion) : null;
  return (
    <li>
      <Link
        to={stageTarget(code, competition)}
        className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-court-blue/10 active:bg-court-raise"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-court-ink">
            {competitionLabel(competition)}
          </span>
          {champion ? (
            <span className="mt-0.5 flex items-start gap-1.5 text-sm">
              <Trophy className="mt-0.5 size-3.5 shrink-0 text-court-gold" aria-label="Campeón" />
              <span className="min-w-0 text-pretty break-words">
                <span className="font-semibold text-court-ink">{champion.name}</span>
                {champion.code && (
                  <span className="ml-1.5 text-xs text-court-muted">{champion.code}</span>
                )}
              </span>
            </span>
          ) : (
            <span className="block truncate text-xs text-court-muted">
              {entrantsText(competition)}
            </span>
          )}
        </span>
        {!champion && (
          <span className="max-w-[45%] shrink-0 truncate text-right text-xs text-court-muted">
            {stage.text}
          </span>
        )}
        <ChevronRight
          className="size-4 shrink-0 text-court-muted transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </Link>
    </li>
  );
}

/**
 * Inicio, «Competencias»: every competition by modality, each one to where it is. `wide`: the
 * whole width, the modalities in two columns on a computer (one modality alone: its list).
 */
function CompetitionsBlock({
  code,
  competitions,
  wide = false,
}: {
  code: string;
  competitions: CategoryView[];
  wide?: boolean;
}) {
  const groups = MODALITIES.map(({ modality, title }) => ({
    modality,
    title,
    entries: competitions.filter((competition) => competition.modality === modality),
  })).filter((group) => group.entries.length > 0);
  return (
    <PortalSection title="Competencias">
      {groups.length === 0 ? (
        <PortalEmpty icon={Trophy} title="Todavía no hay competencias" />
      ) : (
        <div className={wide && groups.length > 1 ? 'gap-4 lg:columns-2' : 'flex flex-col gap-4'}>
          {groups.map(({ modality, title, entries }) => (
            <section
              key={modality}
              className={`flex flex-col gap-2 ${wide && groups.length > 1 ? 'mb-4 break-inside-avoid' : ''}`}
              aria-label={title}
            >
              {groups.length > 1 && (
                <h3 className="text-xs font-semibold text-court-muted">{title}</h3>
              )}
              <ul
                className={`${ROW_CARD} ${
                  wide && groups.length === 1 ? ROW_COLUMNS : 'divide-y divide-court-line'
                }`}
              >
                {entries.map((competition) => (
                  <CompetitionRow key={competition.name} code={code} competition={competition} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </PortalSection>
  );
}

/** The finished tournament: each competition's champion, with their league. */
function ChampionsBlock({ code, competitions }: { code: string; competitions: CategoryView[] }) {
  const crowned = competitions.flatMap((competition) =>
    competition.champion ? [{ competition, champion: sideOf(competition.champion) }] : [],
  );
  if (crowned.length === 0) return null;
  return (
    <PortalSection title="Campeones">
      <ul className={`${ROW_CARD} divide-y divide-court-line`}>
        {crowned.map(({ competition, champion }) => {
          return (
            <li key={competition.name}>
              <Link
                to={stageTarget(code, competition)}
                className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-court-blue/10 active:bg-court-raise"
              >
                <Trophy className="size-4 shrink-0 text-court-gold" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs text-court-muted">
                    {competitionLabel(competition)}
                  </span>
                  <span className="block font-semibold text-pretty break-words text-court-ink">
                    {champion.name}
                  </span>
                </span>
                {champion.code && (
                  <span className="shrink-0 text-sm text-court-muted">{champion.code}</span>
                )}
                <ChevronRight
                  className="size-4 shrink-0 text-court-muted transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </PortalSection>
  );
}

/** Competitions Inicio still lists beside the next matches and the last results. */
const COMPETITIONS_BESIDE = 6;

type Filter = 'todos' | 'vivo' | 'proximos' | 'terminados';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'vivo', label: 'En vivo' },
  { id: 'proximos', label: 'Próximos' },
  { id: 'terminados', label: 'Terminados' },
];

const EMPTY: Record<Filter, string> = {
  todos: 'Todavía no hay partidos sorteados.',
  vivo: 'Ninguna mesa está jugando ahora.',
  proximos: 'No quedan partidos por jugar.',
  terminados: 'Todavía no ha terminado ningún partido.',
};

/** Both sides are known (a bracket's later matches wait for their winners). */
const bothKnown = (match: PortalMatch) => match.sides.every((side) => 'participant' in side);

/** Days from the tournament's first to its last (both counted); null without dates. */
function daysOf(start: string | null, end: string | null): number | null {
  if (start === null) return null;
  if (end === null) return 1;
  const span = Date.parse(`${end}T12:00:00`) - Date.parse(`${start}T12:00:00`);
  return Number.isNaN(span) ? null : Math.round(span / 86_400_000) + 1;
}

/**
 * Inicio of a tournament's public page, as a live-scores app opens. While it is played: the
 * tables playing now (the first one big), the matches that follow at the program's next time,
 * the last results, the competitions (each one to its groups or bracket, or its champion once
 * over), every match by competition, filtered (all, live, coming, over), and the tournament in
 * numbers. Once every competition is over: the podium of the top Individual category, the
 * champions, the matches and the numbers. A block with nothing to show isn't drawn.
 */
export function PortalHomePage() {
  const { code, boards, competitions, data, liveTables } = usePortal();
  const [filter, setFilter] = useState<Filter>('todos');
  const chips = useCenterChosen<HTMLDivElement>(filter);
  const playing = boards.filter((board) => board.current && !board.current.state.finished);

  const matches = tournamentMatches(competitions).filter(bothKnown);
  const isLive = (match: PortalMatch) => liveTables.has(match.key);
  const lists: Record<Filter, PortalMatch[]> = {
    vivo: matches.filter(isLive),
    proximos: matches.filter((match) => !match.summary.finished && !isLive(match)).toSorted(byWhen),
    terminados: matches
      .filter((match) => match.summary.finished)
      .toSorted(byWhen)
      .reverse(),
    todos: [],
  };
  lists.todos = [...lists.vivo, ...lists.proximos, ...lists.terminados];
  const shown = lists[filter];
  const byCompetition = competitions
    .map((competition) => ({
      competition,
      matches: shown.filter((match) => match.competition.name === competition.name),
    }))
    .filter((entry) => entry.matches.length > 0);
  const finished = matches.filter((match) => match.summary.finished).length;

  // Over: every competition with entrants decided.
  const over =
    competitions.length > 0 &&
    competitions.every((competition) => competition.registered > 0 && competition.finished);
  // The podium: the top category's Individual competition that has a champion.
  const podium = over
    ? competitions
        .filter((competition) => competition.modality === 'Individual' && competition.champion)
        .reduce<CategoryView | null>(
          (top, competition) =>
            !top || categoryAge(competition.category) > categoryAge(top.category)
              ? competition
              : top,
          null,
        )
    : null;
  const recent = lists.terminados.slice(0, 4);
  const days = daysOf(data.settings.startDate, data.settings.endDate);
  const stats = [
    { value: String(data.players.length), label: 'inscritos' },
    { value: String(competitions.length), label: 'competencias' },
    { value: `${String(finished)}/${String(matches.length)}`, label: 'partidos jugados' },
    days !== null && { value: String(days), label: days === 1 ? 'día' : 'días' },
    !over && { value: String(playing.length), label: 'mesas en vivo', live: true },
  ].filter((stat) => Boolean(stat)) as { value: string; label: string; live?: boolean }[];

  // While it is played: the next matches, the last results and the competitions side by side
  // (as many columns as there are of them). A long list of competitions goes under the other
  // two, the whole width (beside them it would leave a long empty column).
  const longCompetitions = competitions.length > COMPETITIONS_BESIDE;
  const blocks = [
    lists.proximos.some((match) => match.schedule?.time) && 'next',
    recent.length > 0 && 'recent',
    !longCompetitions && 'competitions',
  ].filter(Boolean).length;

  return (
    <div className="flex flex-col gap-10">
      {over ? (
        <div
          className={`grid grid-cols-[minmax(0,1fr)] gap-10 ${
            podium ? 'lg:grid-cols-[minmax(0,1fr)_24rem]' : ''
          }`}
        >
          {podium && <HomePodium code={code} competition={podium} />}
          <ChampionsBlock code={code} competitions={competitions} />
        </div>
      ) : (
        <>
          {playing.length > 0 && <HomeTables boards={playing} />}
          <div
            className={`grid grid-cols-[minmax(0,1fr)] gap-10 empty:hidden ${
              blocks > 1 ? 'md:grid-cols-2' : ''
            } ${blocks > 2 ? 'xl:grid-cols-3' : ''}`}
          >
            <HomeNext matches={lists.proximos} />
            {recent.length > 0 && (
              <PortalSection title="Últimos resultados">
                <MatchList
                  matches={recent}
                  liveTables={liveTables}
                  showDay
                  limit={4}
                  columns={blocks === 1 ? 'lg' : undefined}
                />
              </PortalSection>
            )}
            {!longCompetitions && <CompetitionsBlock code={code} competitions={competitions} />}
          </div>
          {longCompetitions && <CompetitionsBlock code={code} competitions={competitions} wide />}
        </>
      )}

      <section aria-labelledby="partidos" className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 id="partidos" className="font-display text-lg font-semibold">
            Partidos
          </h2>
          <div
            ref={chips}
            role="group"
            aria-label="Mostrar"
            className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0"
          >
            {FILTERS.map(({ id, label }) => {
              const on = id === filter;
              const count = lists[id].length;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setFilter(id);
                  }}
                  className={`flex items-center gap-1.5 ${filterChip(on)}`}
                >
                  {id === 'vivo' && count > 0 && (
                    <span className="live-blink size-1.5 rounded-full bg-court-ball" />
                  )}
                  {label}
                  <span
                    className={`text-xs tabular-nums ${on ? 'text-court-bg/60' : 'text-court-muted/70'}`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {byCompetition.length === 0 ? (
          <p className="rounded-2xl bg-court-surface/50 ring-1 ring-court-line ring-inset px-4 py-10 text-center text-sm text-court-muted">
            {EMPTY[filter]}
          </p>
        ) : (
          // Keyed by the filter: a new choice starts each list from its first rows.
          <div key={filter} className="flex flex-col gap-4">
            {byCompetition.map(({ competition, matches: rows }) => {
              const stage = stageOf(competition);
              return (
                <MatchList
                  key={competition.name}
                  matches={rows}
                  liveTables={liveTables}
                  limit={filter === 'todos' ? 4 : 6}
                  columns="lg"
                  showDay={filter !== 'vivo'}
                  header={
                    <Link
                      to={stageTarget(code, competition)}
                      className="group flex items-center gap-3"
                    >
                      <span className="h-4 w-1 shrink-0 rounded-full bg-court-blue" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-court-ink">
                          {competitionLabel(competition)}
                        </span>
                        <span className="block truncate text-xs text-court-muted">
                          {stage.text}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-0.5 text-xs font-semibold text-court-accent">
                        {stage.tab === 'llaves' ? 'Llaves' : 'Grupos'}
                        <ChevronRight
                          className="size-3.5 transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                    </Link>
                  }
                />
              );
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="resumen" className="flex flex-col gap-3">
        <h2 id="resumen" className="font-display text-lg font-semibold">
          El torneo
        </h2>
        <dl className="flex flex-wrap items-baseline gap-x-10 gap-y-4">
          {stats.map(({ value, label, live }) => (
            <div key={label} className="flex items-baseline gap-2">
              <dt className="order-2 text-sm text-court-muted">{label}</dt>
              <dd
                className={`font-poster text-4xl leading-none tabular-nums ${
                  live ? 'text-court-ball' : 'text-court-ink'
                }`}
              >
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
