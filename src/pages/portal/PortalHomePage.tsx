import { ChevronRight, Trophy } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { publicPath } from '../../api/public.ts';
import type { CategoryView, PlayedModality } from '../../api/types.ts';
import { competitionLabel, sideOf } from '../../features/portal/format.ts';
import { LiveTableCard } from '../../features/portal/LiveTableCard.tsx';
import { byWhen, tournamentMatches, type PortalMatch } from '../../features/portal/matches.ts';
import { MatchList } from '../../features/portal/MatchList.tsx';
import { PortalEmpty, PortalSection } from '../../features/portal/PortalParts.tsx';
import { useCenterChosen } from '../../features/portal/useCenterChosen.ts';
import { useFlipList } from '../../features/portal/useFlipList.ts';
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

/** Where a competition is: its stage, how much of it is played, and the tab that shows it. */
function stageOf(competition: CategoryView): {
  text: string;
  played: number;
  total: number;
  tab: 'grupos' | 'llaves';
} {
  const { knockout, groupStage } = competition;
  if (competition.finished) {
    return { text: 'Terminada', played: 1, total: 1, tab: knockout ? 'llaves' : 'grupos' };
  }
  if (knockout) {
    const round = knockout.rounds.find((matches) =>
      matches.some((match) => match.playable && !match.summary.finished),
    );
    return {
      text: round?.[0] ? `Llaves · ${round[0].roundName}` : 'Llaves',
      played: knockout.played,
      total: knockout.playable,
      tab: 'llaves',
    };
  }
  if (groupStage) {
    return {
      text: `Grupos · ${String(groupStage.played)} de ${String(groupStage.total)} partidos`,
      played: groupStage.played,
      total: groupStage.total,
      tab: 'grupos',
    };
  }
  return {
    text: competition.registered > 0 ? 'Sorteo pendiente' : 'Sin inscritos',
    played: 0,
    total: 0,
    tab: competition.direct ? 'llaves' : 'grupos',
  };
}

/**
 * A competition on Inicio: its name, how many play it and where it is, and how much is played;
 * once over, its champion. It opens its groups or its bracket.
 */
function CompetitionCard({ code, competition }: { code: string; competition: CategoryView }) {
  const stage = stageOf(competition);
  const percent = stage.total === 0 ? 0 : (stage.played / stage.total) * 100;
  const champion = competition.champion ? sideOf(competition.champion) : null;
  return (
    <li>
      <Link
        to={{
          pathname: `${publicPath(code)}/${stage.tab}`,
          search: `?c=${encodeURIComponent(competition.name)}`,
        }}
        className="group flex h-full items-center gap-3 court-card rounded-xl border px-3.5 py-3 transition hover:border-court-blue/50 hover:[--card-fill:var(--color-court-raise)] active:scale-[0.985]"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-court-ink">
            {competitionLabel(competition)}
          </span>
          <span className="mt-0.5 block text-xs text-court-muted">
            {entrantsText(competition)} · {stage.text}
          </span>
          {champion ? (
            <span className="mt-2 flex items-center gap-2">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-court-gold/15 text-court-gold">
                <Trophy className="size-3.5" aria-label="Campeón" />
              </span>
              <span className="min-w-0 truncate text-sm font-semibold text-court-ink">
                {champion.name}
              </span>
              {champion.code && (
                <span className="shrink-0 text-xs text-court-muted">{champion.code}</span>
              )}
            </span>
          ) : (
            stage.total > 0 && (
              <span
                className="mt-2 block h-1 overflow-hidden rounded-full bg-court-raise"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={stage.total}
                aria-valuenow={stage.played}
                aria-label="Partidos jugados"
              >
                <span
                  className="block h-full rounded-full bg-court-blue"
                  style={{ width: `${String(percent)}%` }}
                />
              </span>
            )
          )}
        </span>
        <ChevronRight
          className="size-5 shrink-0 text-court-muted transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </Link>
    </li>
  );
}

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

/** A number of the tournament, big, with what it counts. */
function Stat({
  value,
  label,
  tone = 'ink',
}: {
  value: string;
  label: string;
  tone?: 'ink' | 'ball';
}) {
  return (
    <div className="rounded-xl bg-court-raise px-3 py-3">
      <p
        className={`font-poster text-3xl leading-none tabular-nums ${
          tone === 'ball' ? 'text-court-ball' : 'text-court-ink'
        }`}
      >
        {value}
      </p>
      <p className="mt-1.5 text-xs text-court-muted">{label}</p>
    </div>
  );
}

/**
 * Inicio of a tournament's public page, as a live-scores app opens: the tables playing now,
 * then every match by competition, filtered (all, live, coming, over), each competition headed
 * by its name and where it is; beside it, the tournament in numbers and its competitions (each
 * one goes to its groups or its bracket, or shows its champion once over).
 */
export function PortalHomePage() {
  const { code, boards, competitions, data, liveTables } = usePortal();
  const [filter, setFilter] = useState<Filter>('todos');
  const chips = useCenterChosen<HTMLDivElement>(filter);
  const playing = boards.filter((board) => board.current && !board.current.state.finished);
  // A table that starts comes in; the others make room for it, or close the gap of one ending.
  const live = useFlipList<HTMLDivElement>(playing.map((board) => board.table).join(','));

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

  const groups = MODALITIES.map(({ modality, title }) => ({
    modality,
    title,
    entries: competitions.filter((competition) => competition.modality === modality),
  })).filter((group) => group.entries.length > 0);

  return (
    <div className="flex flex-col gap-10">
      {playing.length > 0 && (
        <PortalSection
          title="Ahora en las mesas"
          action={
            <Link
              to={`${publicPath(code)}/en-vivo`}
              className="text-sm font-semibold text-court-accent hover:underline"
            >
              Ver todas las mesas
            </Link>
          }
        >
          {/* Side by side, sliding sideways on a phone; a grid on a wider screen. */}
          <div
            ref={live}
            className="relative -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3"
          >
            {playing.map((board) => (
              <LiveTableCard
                key={board.table}
                board={board}
                compact
                className="w-[85%] shrink-0 snap-start sm:w-auto"
              />
            ))}
          </div>
        </PortalSection>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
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
                    className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition active:scale-[0.97] ${
                      on
                        ? 'bg-court-ink text-court-bg'
                        : 'bg-court-surface text-court-muted ring-1 ring-court-line hover:text-court-ink'
                    }`}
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
                    columns="xl"
                    showDay={filter !== 'vivo'}
                    header={
                      <Link
                        to={{
                          pathname: `${publicPath(code)}/${stage.tab}`,
                          search: `?c=${encodeURIComponent(competition.name)}`,
                        }}
                        className="group flex items-center gap-3"
                      >
                        <span className="h-4 w-1 shrink-0 rounded-full bg-court-blue" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-court-ink">
                            {competitionLabel(competition)}
                          </span>
                          <span className="block truncate text-[11px] text-court-muted">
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

        <aside className="flex flex-col gap-8">
          <section aria-labelledby="resumen" className="flex flex-col gap-3">
            <h2 id="resumen" className="font-display text-lg font-semibold">
              El torneo
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <Stat value={String(data.players.length)} label="Inscritos" />
              <Stat value={String(competitions.length)} label="Competencias" />
              <Stat
                value={`${String(finished)}/${String(matches.length)}`}
                label="Partidos jugados"
              />
              <Stat value={String(playing.length)} label="Mesas en vivo" tone="ball" />
            </div>
            {matches.length > 0 && (
              <span
                className="block h-1.5 overflow-hidden rounded-full bg-court-raise"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={matches.length}
                aria-valuenow={finished}
                aria-label="Partidos jugados"
              >
                <span
                  className="block h-full rounded-full bg-linear-to-r from-court-blue to-court-accent"
                  style={{ width: `${String((finished / matches.length) * 100)}%` }}
                />
              </span>
            )}
          </section>

          <section aria-labelledby="competencias" className="flex flex-col gap-3">
            <h2 id="competencias" className="font-display text-lg font-semibold">
              Competencias
            </h2>
            {data.categories.length === 0 ? (
              <PortalEmpty icon={Trophy} title="Todavía no hay competencias" />
            ) : (
              <div className="flex flex-col gap-5">
                {groups.map(({ modality, title, entries }) => (
                  <section key={modality} className="flex flex-col gap-2" aria-label={title}>
                    {groups.length > 1 && (
                      <h3 className="text-xs font-semibold text-court-muted">{title}</h3>
                    )}
                    <ul className="flex flex-col gap-2">
                      {entries.map((competition) => (
                        <CompetitionCard
                          key={competition.name}
                          code={code}
                          competition={competition}
                        />
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
