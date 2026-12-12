import { ArrowRight, Check, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  isTeam,
  isTeamCompetition,
  playersOf,
  TEAM_MODALITY,
  type CategoryView,
  type PlayedModality,
} from '../../api/types.ts';
import { Card } from '../../components/ui/Card.tsx';

/** What a competition still lacks, and the section where it's done. */
interface Pending {
  competition: CategoryView;
  /** "Falta sortear los grupos", "Grupos: 12 de 30 partidos"… */
  text: string;
  /** Section to go to (relative to the tournament). */
  to: 'grupos' | 'llaves' | 'partidos/grupos' | 'partidos/llaves';
  /** 0 to 1: how far along it is (for the bar). */
  progress: number;
}

function pendingOf(competition: CategoryView): Pending | null {
  const { groupStage, knockout } = competition;
  if (competition.finished) return null;
  // Teams play encounters (each one of up to 5 matches).
  const matches = isTeamCompetition(competition) ? 'encuentros' : 'partidos';
  // Doubles (and 1–2 teams): no groups, the whole way is the bracket.
  if (competition.direct) {
    if (!knockout) {
      const what = isTeamCompetition(competition) ? 'la final' : 'la llave';
      return { competition, text: `Falta sortear ${what}`, to: 'llaves', progress: 0 };
    }
    return {
      competition,
      text: `Llave: ${String(knockout.played)} de ${String(knockout.playable)} ${matches}`,
      to: 'partidos/llaves',
      progress: knockout.playable === 0 ? 0 : knockout.played / knockout.playable,
    };
  }
  if (!groupStage) {
    return { competition, text: 'Falta sortear los grupos', to: 'grupos', progress: 0 };
  }
  const { groupRounds } = competition;
  if (groupRounds) {
    // Rounds of groups up to the final group: each round drawn is a step of the way (one more
    // is still to come until the final group is drawn).
    const last = groupRounds.rounds.at(-1);
    const steps = groupRounds.rounds.length + (last?.final ? 0 : 1);
    const done = groupStage.total === 0 ? 0 : groupStage.played / groupStage.total;
    const progress = (groupRounds.rounds.length / steps) * done;
    const { next } = groupRounds;
    if (next) {
      return {
        competition,
        text: next.final ? 'Falta sortear el grupo final' : `Falta sortear la ${next.name}`,
        to: 'grupos',
        progress,
      };
    }
    return {
      competition,
      text: `${last?.final ? 'Grupo final' : (last?.name ?? 'Grupos')}: ${String(groupStage.played)} de ${String(groupStage.total)} ${matches}`,
      to: 'partidos/grupos',
      progress,
    };
  }
  if (groupStage.played < groupStage.total || competition.singleGroup) {
    // The groups are half the way; with a single group, the whole way (there's no bracket).
    const share = competition.singleGroup ? 1 : 0.5;
    return {
      competition,
      text: `Grupos: ${String(groupStage.played)} de ${String(groupStage.total)} ${matches}`,
      to: 'partidos/grupos',
      progress: groupStage.total === 0 ? 0 : (groupStage.played / groupStage.total) * share,
    };
  }
  if (!knockout) {
    return { competition, text: 'Falta sortear las llaves', to: 'llaves', progress: 0.5 };
  }
  return {
    competition,
    text: `Llaves: ${String(knockout.played)} de ${String(knockout.playable)} ${matches}`,
    to: 'partidos/llaves',
    progress: 0.5 + (knockout.playable === 0 ? 0 : (knockout.played / knockout.playable) * 0.5),
  };
}

/**
 * The tournament's competitions (category × division) with players that are not over yet:
 * what each one lacks, with a shortcut to it. The finished ones are listed below, with their
 * champion.
 */
export function PendingCompetitions({
  competitions,
  onSelect,
}: {
  /** Every competition of the tournament. */
  competitions: CategoryView[];
  /** Shows that competition in every section. */
  onSelect: (competition: string) => void;
}) {
  const playing = competitions.filter((competition) => competition.registered > 0);
  const pending = playing.map(pendingOf).filter((entry): entry is Pending => entry !== null);
  const finished = playing.filter((competition) => competition.finished);
  // Nobody registered yet: no category is played.
  if (playing.length === 0) return null;

  return (
    <section aria-labelledby="pending-heading" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="pending-heading" className="text-lg font-semibold">
          {pending.length === 0 ? 'Campeones' : 'Categorías por completar'}
        </h2>
        <p className="font-display text-sm text-neutral-300">
          {finished.length} de {playing.length} terminadas
        </p>
      </div>

      {pending.length > 0 && (
        <Card className="p-0">
          <ul className="divide-y divide-white/10">
            {pending.map(({ competition, text, to, progress }) => (
              <li key={competition.name}>
                <Link
                  to={to}
                  onClick={() => {
                    onSelect(competition.name);
                  }}
                  className="group grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-3 text-left transition-colors hover:bg-white/5 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_8rem_auto]"
                >
                  <span className="truncate font-display font-medium text-white">
                    {competition.name}
                    <span className="ml-2 text-xs font-normal text-neutral-500">
                      {competition.registered}{' '}
                      {isTeamCompetition(competition)
                        ? 'equipos'
                        : competition.direct
                          ? 'parejas'
                          : 'jug.'}
                    </span>
                  </span>
                  <span className="col-start-1 text-sm text-neutral-400 sm:col-start-auto">
                    {text}
                  </span>
                  <span
                    className="col-start-1 h-1.5 overflow-hidden rounded-full bg-neutral-800 sm:col-start-auto"
                    role="progressbar"
                    aria-label={`Avance de ${competition.name}`}
                    aria-valuenow={Math.round(progress * 100)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <span
                      className="block h-full rounded-full bg-primary-500"
                      style={{ width: `${String(Math.round(progress * 100))}%` }}
                    />
                  </span>
                  <ArrowRight
                    className="col-start-2 row-span-3 row-start-1 size-4 text-neutral-500 transition-transform group-hover:translate-x-0.5 group-hover:text-white sm:col-start-auto sm:row-span-1 sm:row-start-auto"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {finished.length > 0 && (
        <div className="flex flex-col gap-5">
          {pending.length > 0 && (
            <h3 className="mt-2 text-base font-semibold text-white">Campeones</h3>
          )}
          {MODALITY_GROUPS.map(({ modality, label }) => {
            const group = finished.filter((competition) => competition.modality === modality);
            if (group.length === 0) return null;
            return (
              <div key={modality} className="flex flex-col gap-2">
                <h3 className="flex items-center gap-2 font-display text-xs font-semibold tracking-wider text-neutral-400 uppercase">
                  {label}
                  <span className="rounded-full bg-white/5 px-2 py-0.5 font-normal text-neutral-500">
                    {group.length}
                  </span>
                </h3>
                <ul className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
                  {group.map((competition) => (
                    <li key={competition.name} className="flex">
                      <ChampionCard competition={competition} onSelect={onSelect} />
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

/** The finished competitions, by modality, in this order. */
const MODALITY_GROUPS: { modality: PlayedModality; label: string }[] = [
  { modality: 'Individual', label: 'Individual' },
  { modality: 'Dobles', label: 'Dobles' },
  { modality: 'Dobles mixtos', label: 'Mixtos' },
  { modality: TEAM_MODALITY, label: 'Equipos' },
];

/** A finished competition and its champion; it opens its bracket (or its groups, without one). */
function ChampionCard({
  competition,
  onSelect,
}: {
  competition: CategoryView;
  onSelect: (competition: string) => void;
}) {
  // The modality is already the group's title: "Dobles · Sub 15 · Masculino" → "Sub 15 · Masculino".
  const parts = competition.name.split(' · ');
  const title = (competition.modality === 'Individual' ? parts : parts.slice(1)).join(' · ');
  const { champion } = competition;
  // A pair's two players, one per line; a team or a player, its name.
  const names = !champion
    ? []
    : isTeam(champion)
      ? [champion.name]
      : playersOf(champion).map((player) => player.name);

  return (
    <Link
      to={competition.knockout ? 'llaves' : 'grupos'}
      onClick={() => {
        onSelect(competition.name);
      }}
      className="flex w-full items-start gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 transition-colors hover:border-amber-300/30 hover:bg-white/[0.06]"
    >
      <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-amber-300/10 text-amber-300">
        <Trophy className="size-3" aria-hidden="true" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-1 font-display text-[0.625rem] font-semibold tracking-wider text-secondary-300 uppercase">
          <Check className="size-2.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{title}</span>
        </span>
        {names.length > 0 ? (
          <span className="flex flex-col text-[0.8125rem] leading-tight font-medium text-white">
            {names.map((name) => (
              <span key={name} className="truncate" title={name}>
                {name}
              </span>
            ))}
          </span>
        ) : (
          <span className="text-[0.8125rem] text-neutral-500">Sin campeón</span>
        )}
      </span>
    </Link>
  );
}
