import { Medal } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { isTeamCompetition, playsGroupRounds, playsRoundRobin } from '../../api/types.ts';
import { ButtonLink } from '../../components/ui/ButtonLink.tsx';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import { SectionHeader } from '../../components/ui/SectionHeader.tsx';
import { Podium } from '../../features/knockout/Podium.tsx';
import { FinalRanking } from '../../features/knockout/FinalRanking.tsx';
import { PrintLink } from '../../features/print/PrintLink.tsx';
import { positionLabels } from '../../features/print/report.ts';
import type { Tournament } from '../../features/tournament/useTournament.ts';

// Final ranking of the competition, computed by the server once it is over: the knockout,
// the table of a single group (no knockout then), the final group of «Grupos sucesivos», or
// the one group of «Todos contra todos» (each player at their place).

/** What is still missing before the ranking can be shown. */
function missingText({ view }: Tournament): string {
  const { groupStage, knockout, singleGroup } = view;
  const teams = isTeamCompetition(view.competition);
  if (view.direct && !knockout) {
    return teams
      ? 'Con 1 o 2 equipos no hay grupos: sortea la final y juégala.'
      : 'Sin grupos en dobles: sortea la llave de parejas y juégala.';
  }
  if (!groupStage && !knockout) return 'Primero hay que sortear y jugar la fase de grupos.';
  const { groupRounds } = view;
  if (groupRounds && groupStage) {
    const last = groupRounds.rounds.at(-1);
    if (groupRounds.next) {
      return groupRounds.next.final
        ? 'Ya se puede sortear el grupo final: hazlo en Grupos y juégalo.'
        : `Ya se puede sortear la ${groupRounds.next.name}: hazlo en Grupos.`;
    }
    if (last?.final) {
      return `Se completa al jugar el grupo final (${String(groupStage.played)} de ${String(groupStage.total)} partidos jugados en total).`;
    }
    return `Se juega la ${last?.name ?? '1.ª ronda'}: el 1.º y el 2.º de cada grupo pasan a la siguiente, hasta el grupo final.`;
  }
  if (playsRoundRobin(view.settings.format, view.competition)) {
    if (!groupStage) return 'Primero hay que sortear el grupo de todos contra todos.';
    return groupStage.played === groupStage.total && groupStage.total > 0
      ? 'Todos los partidos están jugados: falta definir el orden de un empate en Grupos.'
      : `Todos contra todos: la tabla del grupo da el puesto de cada jugador. Se completa al jugar todos sus partidos (${String(groupStage.played)} de ${String(groupStage.total)}).`;
  }
  if (singleGroup && groupStage) {
    return `Es un grupo único: su tabla es el resultado final. Se completa al jugar todos sus partidos (${String(groupStage.played)} de ${String(groupStage.total)}).`;
  }
  if (!knockout) return 'Cuando terminen los grupos, sortea las llaves y juégalas.';
  if (knockout.champion) {
    return 'Ya hay campeón: falta el partido por el 3.er puesto para cerrar la clasificación.';
  }
  return `Se completa al terminar las llaves (${String(knockout.played)} de ${String(knockout.playable)} ${teams ? 'encuentros jugados' : 'partidos jugados'}).`;
}

export function RankingPage() {
  const tournament = useOutletContext<Tournament>();
  const { ranking, settings, singleGroup, champion } = tournament.view;
  const byRounds = playsGroupRounds(settings.format, tournament.view.competition);
  const roundRobin = playsRoundRobin(settings.format, tournament.view.competition);
  const who = isTeamCompetition(tournament.view.competition) ? 'equipos' : 'jugadores';
  // The whole tournament (every category), like the federation's book of results.
  const report = (
    <PrintLink competition={tournament.view.category} path="informe" label="Descargar informe" />
  );

  return (
    <div className="page-stack">
      <SectionHeader
        dock
        title="Clasificación final"
        text={
          byRounds
            ? 'Grupos sucesivos: el grupo final define el podio (su 3.º y su 4.º comparten el bronce). Después van los eliminados de cada ronda, de la última a la primera.'
            : roundRobin
              ? 'Todos contra todos: cada jugador queda en su puesto de la tabla del grupo (no hay llaves).'
              : singleGroup
                ? 'Grupo único: los puestos son los de la tabla del grupo (no hay llaves).'
                : settings.thirdPlaceMatch
                  ? `Puestos de todos los ${who}. El 3.º y el 4.º salen del partido por el 3.er puesto.`
                  : `Puestos de todos los ${who}. Sin partido por el 3.er puesto, los perdedores de semifinal comparten el 3.º.`
        }
      >
        {report}
      </SectionHeader>
      {ranking ? (
        <>
          {/* The podium across the width (the full table below has everyone). */}
          {champion && <Podium ranking={ranking} />}
          <FinalRanking
            ranking={ranking}
            labels={positionLabels(tournament.view)}
            seenKey={`${tournament.view.id}|${tournament.view.category}|clasificacion`}
          />
          {/* Shared ranges come from a bracket (a single group or a lone pair has none). */}
          {byRounds && (
            <p className="text-sm text-neutral-400">
              Los eliminados en la misma ronda comparten el rango de puestos (por ejemplo «5 a 6» en
              la 2.ª ronda y «7 a 12» en la 1.ª), ordenados por su puesto en el grupo.
            </p>
          )}
          {tournament.view.knockout && (
            <p className="text-sm text-neutral-400">
              Como en los libros de la federación, los que pierden en la misma ronda comparten el
              rango de puestos (los de cuartos, «5 a 8»; los de octavos, «9 a 16»).
              {!tournament.view.direct &&
                ' Los eliminados en grupos van después del cuadro según su puesto en el grupo: con un cuadro de 16, los 3.º quedan «17 a 32» y los 4.º «33 a 64».'}
            </p>
          )}
        </>
      ) : (
        <EmptyState icon={Medal} title="El torneo aún no termina" text={missingText(tournament)}>
          <ButtonLink to={byRounds ? '../grupos' : '../llaves'} relative="path" variant="soft">
            {byRounds ? 'Ir a grupos' : 'Ir a las llaves'}
          </ButtonLink>
        </EmptyState>
      )}
    </div>
  );
}
