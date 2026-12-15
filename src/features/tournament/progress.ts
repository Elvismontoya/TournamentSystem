// Where the whole tournament stands (every category), derived from what the API returned (no
// extra requests): status, setup steps and the start countdown. Display only: the rules (who
// won, who advances) are already decided by the server.

import {
  playsGroupRounds,
  playsRoundRobin,
  type CategoryView,
  type Settings,
  type TournamentData,
} from '../../api/types.ts';
import { dateRangeText } from './settingsText.ts';

/**
 * The competitions (category × division) that are played: those with players. While nobody
 * is registered, none.
 */
export function playedCompetitions(data: TournamentData): CategoryView[] {
  return data.categories.filter((competition) => competition.registered > 0);
}

/** Every competition played is over (and there is at least one). */
export function tournamentFinished(data: TournamentData): boolean {
  const played = playedCompetitions(data);
  return played.length > 0 && played.every((competition) => competition.finished);
}

/* ---------- Status ---------- */

export type TournamentStatus = 'draft' | 'registration' | 'playing' | 'finished';

export const STATUS_LABEL: Record<TournamentStatus, string> = {
  draft: 'Borrador',
  registration: 'Inscripciones',
  playing: 'En curso',
  finished: 'Finalizado',
};

/**
 * Borrador (nobody registered) → Inscripciones → En curso (a first result in any category) →
 * Finalizado (every category with players is over).
 */
export function tournamentStatus(data: TournamentData): TournamentStatus {
  if (tournamentFinished(data)) return 'finished';
  const started = data.categories.some(
    ({ groupStage, knockout }) => groupStage?.hasResults || knockout?.hasResults,
  );
  if (started) return 'playing';
  if (data.players.length > 0) return 'registration';
  return 'draft';
}

/* ---------- Setup steps ---------- */

export interface SetupStep {
  title: string;
  text: string;
  /** done; current = the next thing to do; locked = waits for an earlier step. */
  state: 'done' | 'current' | 'locked';
  /** Section to go to (relative to the tournament). */
  action?: { label: string; to: string };
}

/** "1 categoría", "3 categorías". */
const categoriesText = (count: number) =>
  `${String(count)} ${count === 1 ? 'categoría' : 'categorías'}`;

/**
 * Steps of the whole tournament, from registration to the last bracket: each step is done when
 * every category with players has done it. The first one not done is the current one.
 * A single group has no knockout: once its matches are played, its category is over.
 */
export function setupSteps(data: TournamentData): SetupStep[] {
  const { players, settings } = data;
  const played = playedCompetitions(data);
  // Doubles, mixed doubles and 1–2 teams have no groups: they only take the bracket steps.
  const grouped = played.filter((competition) => !competition.direct);
  const drawn = grouped.filter((competition) => competition.groupStage !== null);
  // «Grupos sucesivos»: Individual plays rounds of groups up to the final group, no bracket.
  // «Todos contra todos»: Individual is one group with everyone, its table the final ranking.
  const rankedByGroups = (competition: CategoryView) =>
    playsGroupRounds(settings.format, competition) || playsRoundRobin(settings.format, competition);
  // Categories that go on to a bracket: not a single group, successive rounds nor everyone
  // against everyone, nor a lone pair or team (it is the champion without playing).
  const withBracket = played.filter((competition) =>
    competition.direct
      ? !(competition.finished && competition.knockout === null)
      : !competition.singleGroup && !rankedByGroups(competition),
  );
  const bracketDrawn = withBracket.filter((competition) => competition.knockout !== null);
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
  const groupPlayed = sum(drawn.map((competition) => competition.groupStage?.played ?? 0));
  const groupTotal = sum(drawn.map((competition) => competition.groupStage?.total ?? 0));
  const bracketPlayed = sum(bracketDrawn.map((competition) => competition.knockout?.played ?? 0));
  const bracketTotal = sum(bracketDrawn.map((competition) => competition.knockout?.playable ?? 0));
  // Categories without enough players for a group (and not drawn yet): a warning, not a
  // blocker. Doubles never are: a lone pair is the champion.
  const short = grouped.filter(
    (competition) =>
      competition.groupStage === null && competition.registered < settings.minGroupSize,
  );
  // Successive rounds: their group stage is over with the final group; everyone against
  // everyone, once its ranking is out (every match played, every tie drawn).
  const groupsDone =
    drawn.length === grouped.length &&
    grouped.every((competition) =>
      rankedByGroups(competition)
        ? competition.finished
        : competition.groupStage !== null &&
          competition.groupStage.total > 0 &&
          competition.groupStage.played === competition.groupStage.total,
    );

  let registration = `${String(players.length)} inscritos en ${categoriesText(played.length)}.`;
  if (played.length === 0) registration = 'Aún no hay inscritos.';
  else if (short.length > 0) {
    const names = short.map((competition) => competition.name).join(', ');
    registration = `${String(players.length)} inscritos. Con menos de ${String(settings.minGroupSize)} no se sortean grupos: ${names}.`;
  }
  const drawText = settings.seeded
    ? 'Los mejores del ranking encabezan los grupos; el resto va en serpiente por ranking, separando delegaciones.'
    : 'Todos los jugadores se reparten al azar, separando delegaciones.';

  const steps: (Omit<SetupStep, 'state'> & { done: boolean })[] = [
    {
      title: 'Inscribir participantes',
      text: registration,
      // Done with 2 registered: a category still short is only a warning.
      done: players.length >= 2,
      action: { label: 'Añadir participantes', to: 'participantes' },
    },
  ];
  // Only doubles are played: there are no groups.
  if (played.length === 0 || grouped.length > 0) {
    steps.push(
      {
        title: 'Sortear los grupos',
        text:
          grouped.length === 0
            ? drawText
            : `${String(drawn.length)} de ${categoriesText(grouped.length)} con grupos sorteados.`,
        done: grouped.length > 0 && drawn.length === grouped.length,
        action: { label: 'Sortear grupos', to: 'grupos' },
      },
      {
        title: 'Jugar la fase de grupos',
        text:
          groupTotal > 0
            ? `${String(groupPlayed)} de ${String(groupTotal)} partidos jugados.`
            : 'Carga los resultados set por set; las tablas se calculan solas.',
        done: grouped.length > 0 && groupsDone,
        action: { label: 'Ir a partidos', to: 'partidos/grupos' },
      },
    );
  }
  // Every category a single group: there are no brackets.
  if (played.length === 0 || withBracket.length > 0) {
    steps.push(
      {
        title: 'Sortear las llaves',
        text:
          withBracket.length === 0
            ? `Pasan los ${String(settings.qualifiersPerGroup)} primeros de cada grupo al cuadro principal.`
            : `${String(bracketDrawn.length)} de ${categoriesText(withBracket.length)} con cuadro armado.`,
        done: withBracket.length > 0 && bracketDrawn.length === withBracket.length,
        action: { label: 'Sortear llaves', to: 'llaves' },
      },
      {
        title: 'Jugar las llaves',
        text:
          bracketTotal > 0
            ? `${String(bracketPlayed)} de ${String(bracketTotal)} partidos jugados.`
            : 'El ganador de cada partido pasa solo a la ronda siguiente.',
        done: withBracket.length > 0 && withBracket.every((competition) => competition.finished),
        action: { label: 'Ir a los partidos', to: 'partidos/llaves' },
      },
    );
  }
  const current = steps.findIndex((step) => !step.done);
  return steps.map(({ done, ...step }, index) => ({
    ...step,
    state: done ? 'done' : index === current ? 'current' : 'locked',
    action: index === current ? step.action : undefined,
  }));
}
/* ---------- Dates ---------- */

/** Today as YYYY-MM-DD in the viewer's time zone. */
function todayIso(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${String(now.getFullYear())}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Whole days from `from` to `to` (both YYYY-MM-DD). */
function daysBetween(from: string, to: string): number {
  const day = 24 * 60 * 60 * 1000;
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / day);
}

/**
 * The "Inicio" stat: days to go, ongoing or over (by dates, or once every category has its
 * champion).
 */
export function startStat(
  settings: Settings,
  finished: boolean,
): { value: string; detail: string } {
  const range = dateRangeText(settings);
  if (finished) return { value: 'Finalizado', detail: range ?? 'Todas las categorías con campeón' };
  if (!settings.startDate) return { value: '—', detail: 'Sin fecha de inicio (Configuración)' };

  const today = todayIso();
  const toStart = daysBetween(today, settings.startDate);
  if (toStart > 1) return { value: `${String(toStart)} días`, detail: range ?? '' };
  if (toStart === 1) return { value: 'Mañana', detail: range ?? '' };
  if (toStart === 0) return { value: 'Hoy', detail: range ?? '' };

  const end = settings.endDate ?? settings.startDate;
  if (daysBetween(today, end) >= 0) {
    const day = -toStart + 1;
    const length = daysBetween(settings.startDate, end) + 1;
    return { value: 'En curso', detail: `Día ${String(day)} de ${String(length)}` };
  }
  return { value: 'Terminó', detail: range ?? '' };
}
