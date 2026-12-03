import { ChevronDown, Info, Network, Printer, Shuffle, Table2 } from 'lucide-react';
import { iconButtonClass } from '../../components/ui/buttonStyles.ts';
import { PageToolbar, PlayedCounter } from '../../components/ui/PageToolbar.tsx';
import { PrintGroupsModal } from '../../features/print/PrintGroupsModal.tsx';
import { PrintLink } from '../../features/print/PrintLink.tsx';
import { groupMatchNumber, numberedMatches } from '../../features/print/printing.ts';
import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { ApiError } from '../../api/client.ts';
import { useToast } from '../../components/toast/toastContext.ts';
import { ButtonLink } from '../../components/ui/ButtonLink.tsx';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import type { GroupView, MatchView, Settings } from '../../api/types.ts';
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
import { bestOfLabel, setRuleText, walkoverText } from '../../features/tournament/settingsText.ts';
import type { Tournament } from '../../features/tournament/useTournament.ts';

type MatchState = 'pendiente' | 'en_juego' | 'terminado';
type StateFilter = 'todos' | MatchState;

/** A match's state, as its card shows it (a W.O. is over). */
function stateOf({ summary }: MatchView): MatchState {
  if (summary.finished || summary.walkover) return 'terminado';
  return summary.started ? 'en_juego' : 'pendiente';
}

const STATE_FILTERS: [StateFilter, string][] = [
  ['todos', 'Todos'],
  ['pendiente', 'Pendientes'],
  ['en_juego', 'En juego'],
  ['terminado', 'Terminados'],
];

/** By state: how many of the matches found are in each, and only those of one. Right next to
 * the search. */
function StateFilterBar({
  state,
  counts,
  onChange,
}: {
  state: StateFilter;
  counts: Record<StateFilter, number>;
  onChange: (state: StateFilter) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Estado de los partidos"
      className="flex w-fit max-w-full flex-wrap gap-0.5 rounded-full border border-white/10 bg-neutral-900/60 p-0.5"
    >
      {STATE_FILTERS.map(([value, label]) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={state === value}
          onClick={() => {
            onChange(value);
          }}
          className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 font-display text-[11px] font-semibold tracking-wide uppercase transition-colors ${
            state === value ? 'bg-primary-600 text-white' : 'text-neutral-400 hover:text-white'
          }`}
        >
          {label}
          <span
            className={`rounded-full px-1 text-[10px] tabular-nums ${
              state === value ? 'bg-white/20' : 'bg-neutral-800'
            }`}
          >
            {counts[value]}
          </span>
        </button>
      ))}
    </div>
  );
}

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
  searched,
  searchedBib,
}: MatchCardProps) {
  const toast = useToast();
  const { index: matchIndex } = match;
  const [first, second] = match.players;
  return (
    <ScoreCard
      highlightBib={searchedBib}
      header={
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
          <PrintLink
            compact
            competition={competition}
            path={`grupo/${String(groupIndex)}/partido/${String(matchIndex)}`}
            label={`Imprimir planilla del partido #${String(matchId)} (${String(first + 1)}-${String(second + 1)} del grupo ${group.name})`}
          />
        </>
      }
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

export function MatchesPage() {
  const { view, canEdit, updateSet, updateScore, setWalkover, setSchedule, setCards } =
    useOutletContext<Tournament>();
  const [query, setQuery] = useState('');
  const [state, setState] = useState<StateFilter>('todos');
  const [printing, setPrinting] = useState(false);
  // Groups opened or closed by hand; the others follow whether all their matches are played.
  const [opened, setOpened] = useState<Partial<Record<string, boolean>>>({});
  const groups = view.groupStage?.groups;
  const locked = view.knockout?.hasResults ?? false;

  if (!groups) {
    return (
      <div className="flex flex-col gap-6">
        <SectionHeader title="Partidos" text="Carga los resultados de cada partido, set por set." />
        <EmptyState
          icon={Shuffle}
          title="Primero sortea los grupos"
          text="Los partidos de cada grupo se generan al hacer el sorteo, en el orden 1-3, 2-4, 1-2, 3-4, 1-4, 2-3."
        >
          <ButtonLink to="../grupos" relative="path" variant="soft">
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
  const counts = { todos: 0, pendiente: 0, en_juego: 0, terminado: 0 };
  for (const { matches } of searchedGroups) {
    for (const match of matches) {
      counts.todos++;
      counts[stateOf(match)]++;
    }
  }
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
    <div className="flex flex-col gap-6">
      <SectionHeader
        title="Partidos"
        text={
          canEdit
            ? 'Fase de grupos · escribe los puntos de cada set; el ganador, la tabla y las posiciones se calculan solos.'
            : 'Fase de grupos · resultados de cada partido, set por set.'
        }
      >
        <PlayedCounter played={view.groupStage?.played ?? 0} total={view.groupStage?.total ?? 0} />
      </SectionHeader>

      {/* As in Grupos and Llaves: the state filter on the left; the actions (icon only: the
          label goes to the tooltip and screen readers) and the search on the right. */}
      <PageToolbar
        start={<StateFilterBar state={state} counts={counts} onChange={setState} />}
        actions={
          <>
            <Link
              to="../grupos"
              relative="path"
              title="Ver tablas de grupos"
              className={iconButtonClass}
            >
              <Table2 className="size-4" aria-hidden="true" />
              <span className="sr-only">Ver tablas de grupos</span>
            </Link>
            <button
              type="button"
              title="Imprimir planilla"
              onClick={() => {
                setPrinting(true);
              }}
              className={iconButtonClass}
            >
              <Printer className="size-4" aria-hidden="true" />
              <span className="sr-only">Imprimir planilla</span>
            </button>
            <Link
              to="../llaves"
              relative="path"
              title="Partidos de llaves"
              className={iconButtonClass}
            >
              <Network className="size-4" aria-hidden="true" />
              <span className="sr-only">Partidos de llaves</span>
            </Link>
          </>
        }
        search={<GroupFilterBar query={query} onQueryChange={setQuery} byMatchId />}
      />

      {locked && canEdit && (
        <p className="rounded-xl border border-tertiary-500/40 bg-tertiary-500/10 px-4 py-3 text-sm text-tertiary-200">
          {KNOCKOUT_STARTED} Los partidos de llaves se cargan en la sección Llaves.
        </p>
      )}

      {knockoutMatch && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-dashed border-white/15 px-5 py-4 text-sm text-neutral-300">
          <span>
            El partido #{knockoutMatch.id} es de las llaves: {knockoutMatch.label}.
          </span>
          <ButtonLink to="../llaves" relative="path" variant="soft">
            Ir a llaves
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
                  className="flex items-center gap-3 font-poster text-2xl tracking-tight text-white uppercase"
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
                  {group.finished} de {group.total} partidos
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
                    : `Ver ${String(matches.length)} ${matches.length === 1 ? 'partido' : 'partidos'}`}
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
          competition={view.category}
          groups={groups}
          onClose={() => {
            setPrinting(false);
          }}
        />
      )}
    </div>
  );
}
