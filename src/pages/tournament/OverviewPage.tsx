import { CalendarDays, Check, Lock, Pencil, Swords, Users, type LucideIcon } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import type { Settings, TournamentData } from '../../api/types.ts';
import { ButtonLink } from '../../components/ui/ButtonLink.tsx';
import { Card } from '../../components/ui/Card.tsx';
import { PrintLink } from '../../features/print/PrintLink.tsx';
import { GeneralPodium } from '../../features/tournament/GeneralPodium.tsx';
import { medalTable } from '../../features/tournament/medalTable.ts';
import { PendingCompetitions } from '../../features/tournament/PendingCompetitions.tsx';
import {
  playedCompetitions,
  setupSteps,
  startStat,
  tournamentFinished,
  type SetupStep,
} from '../../features/tournament/progress.ts';
import {
  bestOfLabel,
  dateRangeText,
  matchRuleText,
  scoringText,
} from '../../features/tournament/settingsText.ts';
import type { Tournament } from '../../features/tournament/useTournament.ts';

// The whole tournament's summary (every category, not the one chosen in other sections):
// progress from registration to every champion, key figures, each category's state and the
// settings. Everything comes from the API.

/** Rows of "Detalles del torneo"; settings left empty are skipped. */
function detailsOf(settings: Settings): [string, string][] {
  const rows: [string, string | null][] = [
    ['Deporte', settings.sport],
    ['Modalidad', settings.modalities.join(', ')],
    ['Categorías', settings.categories.join(', ')],
    ['Ramas', settings.divisions.join(', ')],
    ['Fechas', dateRangeText(settings)],
    ['Lugar', settings.location],
    ['Mesas', String(settings.tables)],
    ['Formato', settings.format],
    [
      'Grupos',
      `De ${String(settings.defaultGroupSize)} · clasifica${settings.qualifiersPerGroup === 1 ? ' el 1.º' : 'n 1.º y 2.º'} de cada grupo`,
    ],
    ['Partidos', matchRuleText(settings)],
    ['Llaves', bestOfLabel(settings.knockoutSetsPerMatch)],
    ['Puntuación', scoringText(settings)],
    [
      'Desempate',
      settings.scoring === 'points'
        ? 'Puntos → Entre empatados: puntos, sets, puntos de juego → Sorteo'
        : 'Puntos → Entre empatados: puntos, sets → Sorteo',
    ],
  ];
  return rows.filter((row): row is [string, string] => Boolean(row[1]));
}

/** Key figures of the whole tournament (every category). */
function statsOf(data: TournamentData): {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
}[] {
  const played = playedCompetitions(data);
  let matchesPlayed = 0;
  let matchesTotal = 0;
  for (const { groupStage, knockout } of played) {
    matchesPlayed += (groupStage?.played ?? 0) + (knockout?.played ?? 0);
    matchesTotal += (groupStage?.total ?? 0) + (knockout?.playable ?? 0);
  }
  const withoutGroup = played.reduce(
    (total, { groupStage }) => total + (groupStage?.withoutGroup.length ?? 0),
    0,
  );
  const categories = `${String(played.length)} ${played.length === 1 ? 'categoría' : 'categorías'}`;
  return [
    {
      label: 'Participantes',
      value: String(data.players.length),
      detail:
        withoutGroup > 0
          ? `en ${categories} · ${String(withoutGroup)} sin grupo`
          : `en ${categories} · sin límite de cupos`,
      icon: Users,
    },
    {
      label: 'Partidos jugados',
      value: String(matchesPlayed),
      detail:
        matchesTotal > 0
          ? `de ${String(matchesTotal)} definidos (grupos y llaves)`
          : 'aún sin sorteo',
      icon: Swords,
    },
    {
      label: 'Inicio',
      ...startStat(data.settings, tournamentFinished(data)),
      icon: CalendarDays,
    },
  ];
}

function StepMarker({ state, index }: { state: SetupStep['state']; index: number }) {
  if (state === 'done') {
    return (
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary-500 text-secondary-950">
        <Check className="size-4" aria-hidden="true" />
      </span>
    );
  }
  if (state === 'locked') {
    return (
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-neutral-800 text-neutral-500">
        <Lock className="size-3.5" aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-600 font-display text-sm font-semibold text-white ring-4 ring-primary-500/15">
      {index + 1}
    </span>
  );
}

export function OverviewPage() {
  const { view, data, canEdit, selectCategory } = useOutletContext<Tournament>();
  const details = detailsOf(data.settings);
  const steps = setupSteps(data);
  const stats = statsOf(data);
  const completed = steps.filter((step) => step.state === 'done').length;
  const progress = Math.round((completed / steps.length) * 100);
  const finished = completed === steps.length;
  // The general podium (medals by league), once a category is over: next to the details.
  const medals = medalTable(data.categories);
  const played = playedCompetitions(data);

  return (
    <div className="page-stack">
      {/* Progress of the whole tournament: from registration to every champion. */}
      <Card className="@container flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="title-sub">{finished ? 'Torneo terminado' : 'Avance del torneo'}</h2>
            <p className="mt-2 text-sm text-neutral-400">
              {finished
                ? 'Todas las categorías tienen campeón.'
                : 'De las inscripciones a los campeones, sumando todas las categorías. El paso resaltado es el siguiente.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-neutral-400 tabular-nums">
              {completed} de {steps.length} pasos
            </p>
            {/* The report of the whole tournament (every category). */}
            <PrintLink competition={view.category} path="informe" label="Descargar informe" />
          </div>
        </div>

        <div
          className="h-1.5 overflow-hidden rounded-full bg-neutral-800"
          role="progressbar"
          aria-label="Avance del torneo"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-secondary-500 transition-[width]"
            style={{ width: `${String(progress)}%` }}
          />
        </div>

        <ol className="grid grid-cols-1 gap-3 @lg:grid-cols-2 @3xl:grid-cols-3 @6xl:grid-cols-5">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className={`flex gap-4 rounded-2xl border p-4 ${
                step.state === 'current'
                  ? 'border-primary-400/40 bg-primary-500/[0.06]'
                  : 'border-white/[0.07] bg-neutral-950/30'
              }`}
            >
              <StepMarker state={step.state} index={index} />
              <div className="min-w-0">
                <p
                  className={`font-display font-medium ${
                    step.state === 'locked' ? 'text-neutral-500' : 'text-white'
                  }`}
                >
                  {step.title}
                </p>
                <p className="mt-0.5 text-sm text-neutral-400">{step.text}</p>
                {canEdit && step.action && (
                  <ButtonLink to={step.action.to} className="mt-3 h-8 px-3 text-xs">
                    {step.action.label}
                  </ButtonLink>
                )}
              </div>
            </li>
          ))}
        </ol>
      </Card>

      {/* Key figures */}
      <section aria-label="Cifras del torneo" className="grid gap-3 sm:grid-cols-3">
        {stats.map(({ label, value, detail, icon: Icon }) => (
          <Card key={label} className="flex flex-col gap-2 px-5 py-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-neutral-400">{label}</p>
              <span className="grid size-7 place-items-center rounded-lg bg-linear-to-b from-primary-500/20 to-primary-500/[0.06] text-primary-200 shadow-[inset_0_1px_0_rgb(255_255_255/0.08)] ring-1 ring-primary-400/25 ring-inset">
                <Icon className="size-3.5" aria-hidden="true" />
              </span>
            </div>
            {/* The figure leads the card; label and detail stay quiet around it. */}
            <p className="mt-1 font-display text-[2rem] leading-none font-semibold tracking-[-0.035em] text-white tabular-nums">
              {value}
            </p>
            <p className="truncate text-xs text-neutral-400">{detail}</p>
          </Card>
        ))}
      </section>

      {/* Each category: what it still lacks, and the finished ones with their champion. */}
      <PendingCompetitions competitions={data.categories} onSelect={selectCategory} />

      <div
        className={`grid items-start gap-6 ${medals.length > 0 ? 'lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]' : ''}`}
      >
        {/* Medals by league of every finished category (once one is over): first, the wider. */}
        {medals.length > 0 && <GeneralPodium competitions={played} />}

        <section aria-labelledby="details-heading" className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 id="details-heading" className="title-sub">
              Detalles del torneo
            </h2>
            {canEdit && (
              <ButtonLink to="configuracion" variant="ghost" className="h-8 px-3 text-xs">
                <Pencil className="size-3.5" aria-hidden="true" />
                Editar
              </ButtonLink>
            )}
          </div>
          <Card className="p-0">
            <dl className="divide-y divide-white/[0.06] text-sm">
              {details.map(([term, description]) => (
                <div key={term} className="grid grid-cols-[7.5rem_1fr] gap-3 px-5 py-3">
                  <dt className="text-neutral-400">{term}</dt>
                  <dd className="text-neutral-100">{description}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </section>
      </div>
    </div>
  );
}
