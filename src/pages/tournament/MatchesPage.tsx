import { ChevronDown, Info, Printer, Shuffle } from 'lucide-react';
import { Button } from '../../components/ui/Button.tsx';
import { Pagination } from '../../components/ui/Pagination.tsx';
import { pageCount, pageOf } from '../../components/ui/pageSize.ts';
import { PrintGroupsModal } from '../../features/print/PrintGroupsModal.tsx';
import { PrintLink } from '../../features/print/PrintLink.tsx';
import { groupMatchNumber } from '../../features/print/printing.ts';
import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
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
} from '../../features/groupStage/display.ts';
import { GroupFilterBar } from '../../features/groupStage/GroupFilterBar.tsx';
import { GroupPosition } from '../../features/groupStage/PlayerBadges.tsx';
import { MatchScheduleControl } from '../../features/matches/MatchScheduleControl.tsx';
import { ScoreCard } from '../../features/matches/ScoreCard.tsx';
import { bestOfLabel, setRuleText, walkoverText } from '../../features/tournament/settingsText.ts';
import type { Tournament } from '../../features/tournament/useTournament.ts';

/** Groups shown at a time, each with its matches (as in Grupos). */
const GROUPS_PER_PAGE = 4;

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
}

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
}: MatchCardProps) {
  const toast = useToast();
  const { index: matchIndex } = match;
  const [first, second] = match.players;
  return (
    <ScoreCard
      header={
        <>
          <span
            className="rounded-md bg-neutral-800 px-2 py-0.5 font-display text-sm font-bold text-white tabular-nums"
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
  const [printing, setPrinting] = useState(false);
  const [page, setPage] = useState(1);
  // Groups per page: 4 to start, any number typed, or SHOW_ALL («Todos»).
  const [pageSize, setPageSize] = useState(GROUPS_PER_PAGE);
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
  const groupNumber = groupNumberFromQuery(query);
  const bareNumber = bareNumberFromQuery(query);
  const matchingGroups = groups
    .map((group, groupIndex) => ({
      group,
      groupIndex,
      matches: group.matches.filter(({ players: [first, second] }) => {
        if (groupNumber !== null) return group.name === groupNumber;
        if (group.name === bareNumber) return true;
        return [group.players[first], group.players[second]].some((player) =>
          matchesPlayer(player, query),
        );
      }),
    }))
    .filter(({ matches }) => matches.length > 0);
  // Up to GROUPS_PER_PAGE groups (with their matches) at a time, or all of them.
  const currentPage = Math.min(page, pageCount(matchingGroups.length, pageSize));
  const visibleGroups = pageOf(matchingGroups, currentPage, pageSize);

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
        <ButtonLink to="../grupos" relative="path" variant="outlined">
          Ver tablas de grupos
        </ButtonLink>
        <Button
          variant="outlined"
          onClick={() => {
            setPrinting(true);
          }}
        >
          <Printer className="size-4" aria-hidden="true" />
          Imprimir planilla
        </Button>
        <ButtonLink to="../llaves" relative="path" variant="outlined">
          Partidos de llaves
        </ButtonLink>
      </SectionHeader>

      {locked && canEdit && (
        <p className="rounded-xl border border-tertiary-500/40 bg-tertiary-500/10 px-4 py-3 text-sm text-tertiary-200">
          {KNOCKOUT_STARTED} Los partidos de llaves se cargan en la sección Llaves.
        </p>
      )}

      {/* The search stays under the top bar (h-16 + its border) while scrolling the matches.
          Only the box floats: the strip around it is see-through and lets clicks pass. */}
      <div className="pointer-events-none sticky top-[65px] z-10 -my-3 py-3 [&_input]:shadow-lg [&_input]:shadow-black/40 [&_label]:pointer-events-auto">
        <GroupFilterBar
          query={query}
          onQueryChange={(value) => {
            setQuery(value);
            setPage(1);
          }}
        />
      </div>

      {visibleGroups.length === 0 && (
        <p className="rounded-3xl border border-dashed border-white/15 px-5 py-8 text-center text-sm text-neutral-400">
          Ningún partido coincide con «{query}».
        </p>
      )}

      {/* One group after another (Grupo 1 with its matches, then Grupo 2…); matches in two columns. */}
      <div className="flex flex-col gap-8">
        {visibleGroups.map(({ group, groupIndex, matches }) => {
          // A finished group starts minimized; a search always shows what it found.
          const open = opened[group.name] ?? (!group.complete || query.trim() !== '');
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
                  Grupo {group.name}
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
                    />
                  ))}
                </ol>
              )}
            </section>
          );
        })}
      </div>

      {(matchingGroups.length > GROUPS_PER_PAGE || pageSize !== GROUPS_PER_PAGE) && (
        <div className="overflow-hidden rounded-3xl border border-white/10 bg-neutral-900/45 [&>nav]:border-t-0">
          <Pagination
            page={currentPage}
            pageSize={pageSize}
            freeSize
            total={matchingGroups.length}
            label="grupos"
            onPageChange={(next) => {
              setPage(next);
              // The pages are long (every match of six groups): start the new one at the top.
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </div>
      )}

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
