import { ChevronDown, Info, Network, Printer, Shuffle, Table2 } from 'lucide-react';
import { toolButtonClass } from '../../components/ui/buttonStyles.ts';
import { PageToolbar, PlayedCounter } from '../../components/ui/PageToolbar.tsx';
import { PrintGroupsModal } from '../../features/print/PrintGroupsModal.tsx';
import { groupPrintOptions, type GroupPrintStart } from '../../features/print/printOptions.ts';
import { printInPage, printUrl } from '../../features/print/printing.ts';
import { SplitButton } from '../../components/ui/SplitButton.tsx';
import { EncounterPrintLinks, PrintLink } from '../../features/print/PrintLink.tsx';
import { groupMatchNumber, numberedMatches } from '../../features/print/printing.ts';
import { useState } from 'react';
import { useUrlQuery, useUrlStateFilter } from '../../features/navigation/useUrlParam.ts';
import { Link, Navigate, useOutletContext, useParams } from 'react-router-dom';
import { ApiError } from '../../api/client.ts';
import { useToast } from '../../components/toast/toastContext.ts';
import { ButtonLink } from '../../components/ui/ButtonLink.tsx';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import {
  isTeam,
  isTeamCompetition,
  playsGroupRounds,
  playsRoundRobin,
  type GroupView,
  type MatchView,
  type Settings,
} from '../../api/types.ts';
import { EncounterCard, type EncounterActions } from '../../features/matches/EncounterCard.tsx';
import { SectionHeader } from '../../components/ui/SectionHeader.tsx';
import {
  bareNumberFromQuery,
  groupNumberFromQuery,
  matchesPlayer,
  matchIdFromQuery,
} from '../../features/groupStage/display.ts';
import { GroupFilterBar } from '../../features/groupStage/GroupFilterBar.tsx';
import { GroupPosition } from '../../features/groupStage/PlayerBadges.tsx';
import { MatchScheduleControl } from '../../features/matches/MatchScheduleControl.tsx';
import { ScoreCard } from '../../features/matches/ScoreCard.tsx';
import { countStates, STATE_FILTERS, stateOf } from '../../features/matches/matchState.ts';
import { StateFilterBar } from '../../features/matches/StateFilterBar.tsx';
import {
  bestOfLabel,
  setRuleText,
  teamWalkoverText,
  walkoverText,
} from '../../features/tournament/settingsText.ts';
import type { Tournament } from '../../features/tournament/useTournament.ts';
import { defaultMatchPhase, matchPhasesOf } from '../../features/matches/matchPhases.ts';
import { KnockoutMatchesPage } from './KnockoutMatchesPage.tsx';

const KNOCKOUT_STARTED =
  'Las llaves ya tienen resultados: los partidos de grupo no se pueden cambiar.';

interface MatchCardProps {
  /** Competition key, for the print link. */
  competition: string;
  group: GroupView;
  groupIndex: number;
  /** Match ID: unique in the competition (group matches first, then the bracket's). */
  matchId: number;
  match: MatchView;
  settings: Settings;
  locked: boolean;
  /** Not the organizer: the scores are shown, not editable. */
  readOnly: boolean;
  onChange: Tournament['updateSet'];
  onScore: Tournament['updateScore'];
  onWalkover: Tournament['setWalkover'];
  onSchedule: Tournament['setSchedule'];
  onCards: Tournament['setCards'];
  /** Equipos: what an encounter's card does (lineups and its matches). */
  actions: EncounterActions;
  /** The Match ID being searched (highlighted). */
  searched: number | null;
  /** The player's Nr. being searched (highlighted). */
  searchedBib: number | null;
}

/** Yellow, as a marker: what the search found. */
const FOUND = 'bg-yellow-300 text-neutral-950 ring-2 ring-yellow-300/40';

function MatchCard({
  competition,
  group,
  groupIndex,
  matchId,
  match,
  settings,
  locked,
  readOnly,
  onChange,
  onScore,
  onWalkover,
  onSchedule,
  onCards,
  actions,
  searched,
  searchedBib,
}: MatchCardProps) {
  const toast = useToast();
  const { index: matchIndex } = match;
  const [first, second] = match.players;
  // Equipos: an encounter of five matches, with its lineups.
  const home = group.players.at(first);
  const away = group.players.at(second);
  const encounter =
    match.encounter && home && away && isTeam(home) && isTeam(away)
      ? { encounter: match.encounter, teams: [home, away] as const }
      : null;
  const printPath = `grupo/${String(groupIndex)}/partido/${String(matchIndex)}`;
  const header = (
    <>
      <span
        className={`rounded-md px-2 py-0.5 font-display text-sm font-bold tabular-nums ${
          matchId === searched ? FOUND : 'bg-neutral-800 text-white'
        }`}
        title="Match ID"
      >
        #{matchId}
      </span>
      <span className="rounded-md bg-primary-500/15 px-2 py-0.5 font-display text-sm font-bold text-primary-300">
        {first + 1}-{second + 1}
      </span>
      <MatchScheduleControl
        schedule={match.schedule}
        ownSchedule={match.ownSchedule}
        label={`Partido #${String(matchId)} · ${String(first + 1)}-${String(second + 1)} del Grupo ${group.name}`}
        defaultDate={settings.startDate}
        tables={settings.tables}
        readOnly={readOnly}
        onSave={(schedule) => onSchedule({ phase: 'groups', groupIndex, matchIndex }, schedule)}
      />
      {encounter ? (
        <EncounterPrintLinks
          competition={competition}
          path={printPath}
          name={`#${String(matchId)} (${String(first + 1)}-${String(second + 1)} del grupo ${group.name})`}
          tossed={encounter.encounter.lineup.abc !== null}
        />
      ) : (
        <PrintLink
          compact
          competition={competition}
          path={printPath}
          label={`Imprimir planilla del partido #${String(matchId)} (${String(first + 1)}-${String(second + 1)} del grupo ${group.name})`}
        />
      )}
    </>
  );
  if (encounter) {
    return (
      <EncounterCard
        header={header}
        caption={`Encuentro ${String(first + 1)}-${String(second + 1)} del grupo ${group.name}`}
        teams={encounter.teams}
        badges={[
          <GroupPosition key="home" value={first + 1} />,
          <GroupPosition key="away" value={second + 1} />,
        ]}
        match={{ result: match.result, summary: match.summary, encounter: encounter.encounter }}
        target={{ phase: 'groups', groupIndex, matchIndex }}
        scoring={settings.scoring}
        walkoverText={teamWalkoverText(settings)}
        lockedReason={locked ? KNOCKOUT_STARTED : undefined}
        readOnly={readOnly}
        highlightBib={searchedBib}
        actions={actions}
        onTeamWalkover={(absent) => {
          onWalkover(groupIndex, matchIndex, absent);
        }}
      />
    );
  }
  return (
    <ScoreCard
      highlightBib={searchedBib}
      header={header}
      caption={`Partido ${String(first + 1)}-${String(second + 1)} del grupo ${group.name}`}
      sides={[
        { player: group.players[first], badge: <GroupPosition value={first + 1} /> },
        { player: group.players[second], badge: <GroupPosition value={second + 1} /> },
      ]}
      match={match}
      walkoverText={walkoverText(settings)}
      lockedReason={locked ? KNOCKOUT_STARTED : undefined}
      readOnly={readOnly}
      scoring={settings.scoring}
      onSet={(setIndex, side, value) => {
        onChange(groupIndex, matchIndex, setIndex, side, value);
      }}
      onScore={(side, value) => {
        onScore(groupIndex, matchIndex, side, value);
      }}
      onWalkover={(absent) => {
        onWalkover(groupIndex, matchIndex, absent);
      }}
      cards={match.cards}
      onCards={(side, cards) => {
        onCards({ phase: 'groups', groupIndex, matchIndex }, side, cards).catch(
          (error: unknown) => {
            toast.error(
              'No se pudieron guardar las tarjetas',
              error instanceof ApiError ? error.message : undefined,
            );
          },
        );
      }}
    />
  );
}

/**
 * Partidos: one page per phase, chosen in the menu (Partidos › Grupos, Partidos › Llaves).
 * Without a phase (or one this competition doesn't play), it opens the current one.
 */
export function MatchesPage() {
  const tournament = useOutletContext<Tournament>();
  const { fase } = useParams();
  const phase = matchPhasesOf(tournament.view).find((candidate) => candidate === fase);
  if (!phase) {
    return <Navigate to={`../partidos/${defaultMatchPhase(tournament.view)}`} replace />;
  }
  return phase === 'llaves' ? (
    <KnockoutMatchesPage tournament={tournament} />
  ) : (
    <GroupMatchesPage tournament={tournament} />
  );
}

/** Partidos › Grupos: the matches of each group (Individual). */
function GroupMatchesPage({ tournament }: { tournament: Tournament }) {
  const { view, canEdit, updateSet, updateScore, setWalkover, setSchedule, setCards } = tournament;
  const actions: EncounterActions = tournament;
  const { slug = '' } = useParams();
  // Equipos: each group match is an encounter between two teams.
  const teams = isTeamCompetition(view.competition);
  // The search and the state filter live in the URL (kept on reload and in a shared link).
  const [query, setQuery] = useUrlQuery();
  const [state, setState] = useUrlStateFilter();
  // The print window, and what comes chosen in it (null: closed).
  const [printing, setPrinting] = useState<GroupPrintStart | null>(null);
  // Groups opened or closed by hand; the others follow whether all their matches are played.
  const [opened, setOpened] = useState<Partial<Record<string, boolean>>>({});
  const groups = view.groupStage?.groups;
  const locked = view.knockout?.hasResults ?? false;

  if (!groups) {
    return (
      <div className="page-stack">
        <SectionHeader title="Partidos" text="Carga los resultados de cada partido, set por set." />
        <EmptyState
          icon={Shuffle}
          title="Primero sortea los grupos"
          text="Los partidos de cada grupo se generan al hacer el sorteo, en el orden 1-3, 2-4, 1-2, 3-4, 1-4, 2-3."
        >
          <ButtonLink to="../grupos" variant="soft">
            Ir a grupos
          </ButtonLink>
        </EmptyState>
      </div>
    );
  }

  // Groups with matches found by the search. A group number search shows all of that
  // group's matches; a name search shows only the matches of the searched player.
  // A bare number ("3") is group 3 (all its matches) as well as the player with Nr. 3.
  // A Match ID ("#23", as on the scoresheets) shows only that match; a bare number ("23")
  // shows that match too, besides group 23 and the player with Nr. 23.
  const groupNumber = groupNumberFromQuery(query);
  const bareNumber = bareNumberFromQuery(query);
  const matchId = matchIdFromQuery(query);
  const anyId = matchId ?? (bareNumber === null ? null : Number(bareNumber));
  // A player's Nr.: a bare number ("23") or "nr 23".
  const nrMatch = /^nr\.?\s*(\d+)$/i.exec(query.trim());
  const searchedBib =
    bareNumber === null ? (nrMatch ? Number(nrMatch[1]) : null) : Number(bareNumber);
  const searchedGroups = groups
    .map((group, groupIndex) => ({
      group,
      groupIndex,
      matches: group.matches.filter(({ index, players: [first, second] }) => {
        if (matchId !== null) return groupMatchNumber(groups, groupIndex, index) === matchId;
        if (groupNumber !== null) return group.name === groupNumber;
        if (group.name === bareNumber) return true;
        if (anyId !== null && groupMatchNumber(groups, groupIndex, index) === anyId) return true;
        return [group.players[first], group.players[second]].some((player) =>
          matchesPlayer(player, query),
        );
      }),
    }))
    .filter(({ matches }) => matches.length > 0);
  // How many of the searched matches are in each state (shown on the filter), then only the
  // chosen state's.
  const counts = countStates(searchedGroups.flatMap(({ matches }) => matches));
  const visibleGroups =
    state === 'todos'
      ? searchedGroups
      : searchedGroups
          .map((entry) => ({
            ...entry,
            matches: entry.matches.filter((match) => stateOf(match) === state),
          }))
          .filter(({ matches }) => matches.length > 0);
  // Not a group match: maybe one of the bracket (their Match IDs follow the groups').
  const knockoutMatch =
    anyId !== null && view.knockout
      ? numberedMatches(view.knockout).find((entry) => entry.id === anyId)
      : undefined;

  return (
    <div className="page-stack">
      <SectionHeader
        title="Partidos"
        text={
          teams
            ? canEdit
              ? 'Fase de grupos · en cada encuentro carga la alineación de los dos equipos y luego cada partido; gana el encuentro el primero en llegar a 3.'
              : 'Fase de grupos · cada encuentro con sus partidos, set por set.'
            : canEdit
              ? 'Fase de grupos · escribe los puntos de cada set; el ganador, la tabla y las posiciones se calculan solos.'
              : 'Fase de grupos · resultados de cada partido, set por set.'
        }
      >
        <PlayedCounter played={view.groupStage?.played ?? 0} total={view.groupStage?.total ?? 0} />
      </SectionHeader>

      {/* As in Grupos and Llaves: the state filter on the left; the actions (icon and
          label) and the search on the right. */}
      <PageToolbar
        start={<StateFilterBar state={state} counts={counts} onChange={setState} />}
        actions={
          <>
            <Link to="../grupos" title="Ver tablas de grupos" className={toolButtonClass}>
              <Table2 className="size-4" aria-hidden="true" />
              Tablas de grupos
            </Link>
            <SplitButton
              icon={Printer}
              label="Imprimir planilla"
              menuLabel="Más opciones de impresión"
              onClick={() => {
                setPrinting({});
              }}
              options={groupPrintOptions({
                teams,
                matches: true,
                open: setPrinting,
                printAllGroups: () => {
                  printInPage(printUrl(slug, view.category, 'grupo/todos'));
                },
              })}
            />
            {!view.singleGroup &&
              !playsGroupRounds(view.settings.format, view.competition) &&
              !playsRoundRobin(view.settings.format, view.competition) && (
                <Link
                  to="../partidos/llaves"
                  title="Partidos de llaves"
                  className={toolButtonClass}
                >
                  <Network className="size-4" aria-hidden="true" />
                  Partidos de llaves
                </Link>
              )}
          </>
        }
        search={<GroupFilterBar query={query} onQueryChange={setQuery} byMatchId />}
      />

      {locked && canEdit && (
        <p className="rounded-xl border border-tertiary-500/40 bg-tertiary-500/10 px-4 py-3 text-sm text-tertiary-200">
          {KNOCKOUT_STARTED} Los partidos de llaves se cargan en Partidos › Llaves.
        </p>
      )}

      {knockoutMatch && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-dashed border-white/15 px-5 py-4 text-sm text-neutral-300">
          <span>
            El partido #{knockoutMatch.id} es de las llaves: {knockoutMatch.label}.
          </span>
          <ButtonLink
            to={`../partidos/llaves?buscar=${encodeURIComponent(`#${String(knockoutMatch.id)}`)}`}
            variant="soft"
          >
            Ver en Partidos › Llaves
          </ButtonLink>
        </div>
      )}
      {!knockoutMatch && visibleGroups.length === 0 && (
        <p className="rounded-3xl border border-dashed border-white/15 px-5 py-8 text-center text-sm text-neutral-400">
          {matchId !== null
            ? `No hay ningún partido con el Match ID #${String(matchId)}.`
            : query.trim() === ''
              ? `No hay partidos ${STATE_FILTERS.find(([value]) => value === state)?.[1].toLowerCase() ?? ''}.`
              : `Ningún partido coincide con «${query}»${state === 'todos' ? '' : ' en ese estado'}.`}
        </p>
      )}

      {/* One group after another (Grupo 1 with its matches, then Grupo 2…); matches in two columns. */}
      <div className="flex flex-col gap-8">
        {visibleGroups.map(({ group, groupIndex, matches }) => {
          // A finished group starts minimized; a search or a state filter always shows what it
          // found.
          const open =
            opened[group.name] ?? (!group.complete || query.trim() !== '' || state !== 'todos');
          return (
            <section
              key={group.name}
              aria-labelledby={`matches-group-${group.name}`}
              className="flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-3">
                <h3
                  id={`matches-group-${group.name}`}
                  className="flex items-center gap-3 font-poster text-2xl tracking-normal text-white uppercase"
                >
                  <span
                    className={
                      group.name === (groupNumber ?? bareNumber)
                        ? `-mx-1.5 rounded-md px-1.5 ${FOUND}`
                        : undefined
                    }
                  >
                    Grupo {group.name}
                  </span>
                  {group.complete && (
                    <span className="rounded-md bg-secondary-500/15 px-2 py-0.5 text-xs font-medium text-secondary-300">
                      Terminado
                    </span>
                  )}
                </h3>
                <span className="ml-auto text-sm text-neutral-400 tabular-nums">
                  {group.finished} de {group.total} {teams ? 'encuentros' : 'partidos'}
                </span>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => {
                    setOpened((current) => ({ ...current, [group.name]: !open }));
                  }}
                  className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-neutral-400 hover:bg-neutral-800 hover:text-white"
                >
                  <ChevronDown
                    className={`size-3.5 transition-transform ${open ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                  {open
                    ? 'Ocultar'
                    : `Ver ${String(matches.length)} ${
                        teams
                          ? matches.length === 1
                            ? 'encuentro'
                            : 'encuentros'
                          : matches.length === 1
                            ? 'partido'
                            : 'partidos'
                      }`}
                </button>
              </div>
              {open && (
                <ol className="grid animate-unfold grid-cols-1 gap-4 xl:grid-cols-2">
                  {matches.map((match) => (
                    <MatchCard
                      key={`${group.name}-${String(match.index)}`}
                      competition={view.category}
                      group={group}
                      groupIndex={groupIndex}
                      matchId={groupMatchNumber(groups, groupIndex, match.index)}
                      match={match}
                      settings={view.settings}
                      locked={locked}
                      readOnly={!canEdit}
                      onChange={updateSet}
                      onScore={updateScore}
                      onWalkover={setWalkover}
                      onSchedule={setSchedule}
                      onCards={setCards}
                      actions={actions}
                      searched={anyId}
                      searchedBib={searchedBib}
                    />
                  ))}
                </ol>
              )}
            </section>
          );
        })}
      </div>

      <p className="flex items-start gap-2 text-sm text-neutral-400">
        <Info className="mt-0.5 size-4 shrink-0 text-primary-300" aria-hidden="true" />
        {setRuleText(view.settings)} · {bestOfLabel(view.settings.setsPerMatch).toLowerCase()}: gana
        quien llega a {view.settings.setsToWin} {view.settings.setsToWin === 1 ? 'set' : 'sets'}. Un
        set inválido se marca en rojo.
      </p>
      {printing && (
        <PrintGroupsModal
          start={printing}
          competition={view.category}
          groups={groups}
          teams={teams}
          onClose={() => {
            setPrinting(null);
          }}
        />
      )}
    </div>
  );
}
