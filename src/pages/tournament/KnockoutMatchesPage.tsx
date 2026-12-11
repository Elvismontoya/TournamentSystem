import { Network, Printer, Trophy } from 'lucide-react';
import { useState } from 'react';
import { useUrlQuery, useUrlStateFilter } from '../../features/navigation/useUrlParam.ts';
import { Link } from 'react-router-dom';
import { isTeamCompetition, participantName } from '../../api/types.ts';
import { toolButtonClass } from '../../components/ui/buttonStyles.ts';
import { ButtonLink } from '../../components/ui/ButtonLink.tsx';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import { PageToolbar, PlayedCounter } from '../../components/ui/PageToolbar.tsx';
import { SectionHeader } from '../../components/ui/SectionHeader.tsx';
import { GroupFilterBar } from '../../features/groupStage/GroupFilterBar.tsx';
import { KnockoutMatches } from '../../features/knockout/KnockoutMatches.tsx';
import { knockoutSearch, playableMatches } from '../../features/knockout/knockoutMatchSearch.ts';
import { countStates } from '../../features/matches/matchState.ts';
import { StateFilterBar } from '../../features/matches/StateFilterBar.tsx';
import { PrintMatchModal } from '../../features/print/PrintMatchModal.tsx';
import {
  knockoutPrintOptions,
  type KnockoutPrintStart,
} from '../../features/print/printOptions.ts';
import { SplitButton } from '../../components/ui/SplitButton.tsx';
import type { Tournament } from '../../features/tournament/useTournament.ts';

/**
 * Partidos › Llaves: the bracket's matches, round by round, in every modality (in doubles they
 * are all the matches: there are no groups). The bracket itself is drawn and seen in Llaves.
 * `?buscar=` opens it with a search (e.g. a Match ID found from Partidos › Grupos).
 */
export function KnockoutMatchesPage({ tournament }: { tournament: Tournament }) {
  const {
    view,
    canEdit,
    updateKnockoutSet,
    updateKnockoutScore,
    setKnockoutWalkover,
    setSchedule,
    setCards,
  } = tournament;
  const { knockout, settings } = view;
  const { direct } = view;
  const teams = isTeamCompetition(view.competition);
  // The search and the state filter live in the URL (kept on reload and in a shared link).
  const [query, setQuery] = useUrlQuery();
  const [state, setState] = useUrlStateFilter();
  // The print window, and what comes chosen in it (null: closed).
  const [printing, setPrinting] = useState<KnockoutPrintStart | null>(null);

  const header = (
    <SectionHeader
      title="Partidos"
      text={
        direct && teams
          ? 'Final · con 1 o 2 equipos no hay grupos: se juega la final directamente.'
          : direct
            ? `Llave · en ${view.competition.modality.toLowerCase()} no hay grupos: los partidos son los de la llave, ronda por ronda.`
            : canEdit
              ? 'Llaves · escribe los puntos de cada set; el ganador pasa solo a la ronda siguiente.'
              : 'Llaves · resultados de cada partido, set por set.'
      }
    >
      {knockout && <PlayedCounter played={knockout.played} total={knockout.playable} />}
    </SectionHeader>
  );

  // A lone pair (or team): no matches, it is the champion.
  if (!knockout && direct && view.champion) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <EmptyState
          icon={Trophy}
          title={teams ? 'Un solo equipo: no hay encuentros' : 'Una sola pareja: no hay partidos'}
          text={
            teams
              ? `${participantName(view.champion)} es el único equipo inscrito: es el campeón sin jugar.`
              : `${participantName(view.champion)} es la única pareja inscrita: es la campeona sin jugar.`
          }
        >
          <ButtonLink to="../clasificacion" variant="soft">
            Ver clasificación
          </ButtonLink>
        </EmptyState>
      </div>
    );
  }

  if (!knockout) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <EmptyState
          icon={Network}
          title={
            direct && teams
              ? 'Primero sortea la final'
              : direct
                ? 'Primero sortea la llave'
                : 'Las llaves aún no se sortean'
          }
          text={
            direct && teams
              ? 'El encuentro de la final se genera al sortearla en Llaves (se necesitan 2 equipos).'
              : direct
                ? 'Los partidos de las parejas se generan al sortear la llave (o armarla a mano).'
                : 'Se sortean en Llaves al terminar los grupos; sus partidos aparecen aquí, ronda por ronda.'
          }
        >
          <ButtonLink to="../llaves" variant="soft">
            Ir a llaves
          </ButtonLink>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {header}
      <PageToolbar
        start={
          <StateFilterBar
            state={state}
            counts={countStates(
              playableMatches(knockout).filter(knockoutSearch(knockout, query).found),
            )}
            onChange={setState}
          />
        }
        actions={
          <>
            <SplitButton
              icon={Printer}
              label="Imprimir planillas"
              menuLabel="Más opciones de impresión"
              onClick={() => {
                setPrinting({});
              }}
              options={knockoutPrintOptions({
                teams: isTeamCompetition(view.competition),
                open: setPrinting,
              })}
            />
            <Link to="../llaves" title="Ver sorteos de llaves" className={toolButtonClass}>
              <Network className="size-4" aria-hidden="true" />
              Ver llaves
            </Link>
          </>
        }
        search={<GroupFilterBar query={query} onQueryChange={setQuery} noGroups />}
      />
      <KnockoutMatches
        knockout={knockout}
        settings={settings}
        competition={view.category}
        onSet={updateKnockoutSet}
        onScore={updateKnockoutScore}
        onWalkover={setKnockoutWalkover}
        onSchedule={setSchedule}
        onCards={setCards}
        actions={tournament}
        readOnly={!canEdit}
        query={query}
        state={state}
      />
      {printing && (
        <PrintMatchModal
          start={printing}
          competition={view.category}
          knockout={knockout}
          teams={isTeamCompetition(view.competition)}
          onClose={() => {
            setPrinting(null);
          }}
        />
      )}
    </div>
  );
}
