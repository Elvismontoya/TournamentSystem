import { ChevronRight, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { publicPath } from '../../api/public.ts';
import type { CategoryView, PlayedModality } from '../../api/types.ts';
import { competitionLabel, sideOf } from '../../features/portal/format.ts';
import { LiveTableCard } from '../../features/portal/LiveTableCard.tsx';
import { PlayerFinder } from '../../features/portal/PlayerFinder.tsx';
import { PortalEmpty, PortalSection } from '../../features/portal/PortalParts.tsx';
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
        className="group flex h-full items-center gap-4 rounded-2xl border border-court-line bg-court-surface px-4 py-3.5 transition-colors hover:border-court-blue/50"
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
                className="mt-2 block h-1.5 overflow-hidden rounded-full bg-court-bg"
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

/**
 * Inicio of a tournament's public page: «¿Dónde juegas?» (a player finds their matches), what
 * is being played right now, and every competition by modality with where it is, or its
 * champion once over (each one goes to its groups or its bracket).
 */
export function PortalHomePage() {
  const { code, boards, competitions, data } = usePortal();
  const playing = boards.filter((board) => board.current && !board.current.state.finished);
  const groups = MODALITIES.map(({ modality, title }) => ({
    modality,
    title,
    entries: competitions.filter((competition) => competition.modality === modality),
  })).filter((group) => group.entries.length > 0);

  return (
    <div className="flex flex-col gap-10">
      <PlayerFinder />
      {playing.length > 0 && (
        <PortalSection
          title="Ahora en las mesas"
          action={
            <Link
              to={`${publicPath(code)}/en-vivo`}
              className="text-sm font-semibold text-court-blue hover:underline"
            >
              Ver todas las mesas
            </Link>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {playing.map((board) => (
              <LiveTableCard key={board.table} board={board} compact />
            ))}
          </div>
        </PortalSection>
      )}

      <PortalSection title="Competencias">
        {data.categories.length === 0 ? (
          <PortalEmpty icon={Trophy} title="Todavía no hay competencias" />
        ) : (
          <div className="flex flex-col gap-6">
            {groups.map(({ modality, title, entries }) => (
              <section key={modality} className="flex flex-col gap-2.5" aria-label={title}>
                {groups.length > 1 && (
                  <h3 className="text-sm font-semibold text-court-muted">{title}</h3>
                )}
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {entries.map((competition) => (
                    <CompetitionCard key={competition.name} code={code} competition={competition} />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </PortalSection>
    </div>
  );
}
