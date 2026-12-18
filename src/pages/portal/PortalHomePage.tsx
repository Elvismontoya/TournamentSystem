import { ChevronRight, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { publicPath } from '../../api/public.ts';
import type { CategoryView } from '../../api/types.ts';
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
 * Inicio of a tournament's public page: «¿Dónde juegas?» (a player finds their matches), what
 * is being played right now, the champions so far,
 * and every competition with where it is (each one goes to its groups or its bracket).
 */
export function PortalHomePage() {
  const { code, boards, competitions, data } = usePortal();
  const playing = boards.filter((board) => board.current && !board.current.state.finished);
  const champions = competitions.filter((competition) => competition.champion !== null);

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

      {champions.length > 0 && (
        <PortalSection title="Campeones">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {champions.map((competition) => {
              if (!competition.champion) return null;
              const champion = sideOf(competition.champion);
              return (
                <li
                  key={competition.name}
                  className="flex items-center gap-3 rounded-2xl border border-court-line bg-court-surface px-4 py-3"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-court-ball/15 text-court-ball">
                    <Trophy className="size-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs text-court-muted">
                      {competitionLabel(competition)}
                    </span>
                    <span className="block truncate font-semibold text-court-ink">
                      {champion.name}
                    </span>
                    {champion.code && (
                      <span className="block text-xs text-court-muted">{champion.code}</span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </PortalSection>
      )}

      <PortalSection title="Competencias">
        {data.categories.length === 0 ? (
          <PortalEmpty icon={Trophy} title="Todavía no hay competencias" />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {competitions.map((competition) => {
              const stage = stageOf(competition);
              const percent = stage.total === 0 ? 0 : (stage.played / stage.total) * 100;
              return (
                <li key={competition.name}>
                  <Link
                    to={{
                      pathname: `${publicPath(code)}/${stage.tab}`,
                      search: `?c=${encodeURIComponent(competition.name)}`,
                    }}
                    className="group flex items-center gap-4 rounded-2xl border border-court-line bg-court-surface px-4 py-3.5 transition-colors hover:border-court-blue/50"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-court-ink">
                        {competitionLabel(competition)}
                      </span>
                      <span className="mt-0.5 block text-xs text-court-muted">
                        {entrantsText(competition)} · {stage.text}
                      </span>
                      {stage.total > 0 && (
                        <span
                          className="mt-2 block h-1.5 overflow-hidden rounded-full bg-court-bg"
                          role="progressbar"
                          aria-valuemin={0}
                          aria-valuemax={stage.total}
                          aria-valuenow={stage.played}
                          aria-label="Partidos jugados"
                        >
                          <span
                            className={`block h-full rounded-full ${
                              competition.finished ? 'bg-court-win' : 'bg-court-blue'
                            }`}
                            style={{ width: `${String(percent)}%` }}
                          />
                        </span>
                      )}
                    </span>
                    <ChevronRight
                      className="size-5 shrink-0 text-court-muted transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </PortalSection>
    </div>
  );
}
