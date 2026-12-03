import {
  ChevronDown,
  Info,
  Lock,
  Maximize2,
  Minimize2,
  Network,
  Pencil,
  Shuffle,
  TriangleAlert,
} from 'lucide-react';
import { useState } from 'react';
import { useOutletContext, useParams } from 'react-router-dom';
import type {
  BracketSlot,
  KnockoutMatchView,
  KnockoutView,
  Player,
  Settings,
} from '../../api/types.ts';
import { Modal } from '../../components/Modal.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { iconButtonClass } from '../../components/ui/buttonStyles.ts';
import { PageToolbar, PlayedCounter } from '../../components/ui/PageToolbar.tsx';
import { ButtonLink } from '../../components/ui/ButtonLink.tsx';
import { Card } from '../../components/ui/Card.tsx';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import { SectionHeader } from '../../components/ui/SectionHeader.tsx';
import {
  bareNumberFromQuery,
  matchesPlayer,
  matchIdFromQuery,
  roundName,
} from '../../features/groupStage/display.ts';
import { GroupFilterBar } from '../../features/groupStage/GroupFilterBar.tsx';
import { PlayerBib } from '../../features/groupStage/PlayerBadges.tsx';
import type { Tournament } from '../../features/tournament/useTournament.ts';
import { BracketView, HalfArrow, type SlotInfo } from '../../features/knockout/BracketView.tsx';
import { ChampionShowcase } from '../../features/knockout/ChampionShowcase.tsx';
import { ApiError } from '../../api/client.ts';
import { useToast } from '../../components/toast/toastContext.ts';
import {
  ManualBracketEditor,
  type BibResolution,
} from '../../features/knockout/ManualBracketEditor.tsx';
import { MatchScheduleControl } from '../../features/matches/MatchScheduleControl.tsx';
import { ScoreCard } from '../../features/matches/ScoreCard.tsx';
import {
  countStates,
  STATE_FILTERS,
  stateOf,
  type StateFilter,
} from '../../features/matches/matchState.ts';
import { StateFilterBar } from '../../features/matches/StateFilterBar.tsx';
import { PrintLink } from '../../features/print/PrintLink.tsx';
import { PrintMatchModal } from '../../features/print/PrintMatchModal.tsx';
import { PrintMenu } from '../../features/print/PrintMenu.tsx';
import { matchNumber, printInPage, printUrl } from '../../features/print/printing.ts';
import { knockoutWalkoverText } from '../../features/tournament/settingsText.ts';

const LOCKED_MATCH =
  'Ya hay resultados en el partido siguiente (o en el del 3.er puesto): bórralos primero para cambiar este.';

/**
 * The search of the knockout matches: a match by its number ("#23"), a player by Nr. ("nr 12")
 * or name/league; a bare number ("23") finds both the match 23 and the player with Nr. 23.
 */
function knockoutSearch(knockout: KnockoutView, query: string) {
  const searching = query.trim() !== '';
  const matchId = matchIdFromQuery(query);
  const bareNumber = bareNumberFromQuery(query);
  const searchedId = matchId ?? (bareNumber === null ? null : Number(bareNumber));
  const nrMatch = /^nr\.?\s*(\d+)$/i.exec(query.trim());
  const searchedBib =
    bareNumber === null ? (nrMatch ? Number(nrMatch[1]) : null) : Number(bareNumber);
  const found = (match: KnockoutMatchView) => {
    if (!searching) return true;
    const id = matchNumber(knockout, match.round, match.index);
    if (matchId !== null) return id === matchId;
    if (searchedId !== null && id === searchedId) return true;
    return match.entrants.some(
      (entrant) => entrant.kind === 'player' && matchesPlayer(entrant.player, query),
    );
  };
  return { searching, matchId, searchedId, searchedBib, found };
}

/** Every knockout match with both players (the 3rd-place one included). */
function playableMatches(knockout: KnockoutView): KnockoutMatchView[] {
  const all = [...knockout.rounds.flat(), ...(knockout.thirdPlace ? [knockout.thirdPlace] : [])];
  return all.filter((match) => match.playable);
}

/** Why no knockout match is listed: the search, the state filter, or none playable yet. */
function emptyText({
  searching,
  matchId,
  query,
  state,
}: {
  searching: boolean;
  matchId: number | null;
  query: string;
  state: StateFilter;
}): string {
  const inState = state === 'todos' ? '' : ' en ese estado';
  if (searching && matchId !== null) {
    return `No hay ningún partido de llaves con el número #${String(matchId)}${inState}.`;
  }
  if (searching) return `Ningún partido de llaves coincide con «${query}»${inState}.`;
  if (state === 'todos') {
    return 'Los partidos aparecen aquí cuando sus dos jugadores están definidos (al terminar los grupos).';
  }
  const label = STATE_FILTERS.find(([value]) => value === state)?.[1] ?? '';
  return `No hay partidos de llaves ${label.toLowerCase()}.`;
}

/** Knockout matches to play, round by round, with the same scoresheet as the group stage. */
function KnockoutMatches({
  knockout,
  settings,
  competition,
  onSet,
  onScore,
  onWalkover,
  onSchedule,
  onCards,
  readOnly,
  query,
  state,
}: {
  /** The search (in the bar above the bracket): a match number, a player's Nr. or name. */
  query: string;
  /** Only the matches in this state (the filter next to the search). */
  state: StateFilter;
  knockout: KnockoutView;
  settings: Settings;
  /** Competition key, for the print links. */
  competition: string;
  onSet: Tournament['updateKnockoutSet'];
  onScore: Tournament['updateKnockoutScore'];
  onWalkover: Tournament['setKnockoutWalkover'];
  onSchedule: Tournament['setSchedule'];
  onCards: Tournament['setCards'];
  /** Not the organizer: the scores are shown, not editable. */
  readOnly: boolean;
}) {
  const toast = useToast();
  const { thirdPlace } = knockout;
  const { searching, matchId, searchedId, searchedBib, found } = knockoutSearch(knockout, query);
  const filtering = searching || state !== 'todos';
  // The match for 3rd place goes right before the final (it is usually played first).
  const sections = [...knockout.rounds];
  if (thirdPlace) sections.splice(-1, 0, [thirdPlace]);
  const rounds = sections
    .map((matches) => {
      const playable = matches.filter(
        (match) =>
          match.playable && found(match) && (state === 'todos' || stateOf(match) === state),
      );
      const waiting = matches.filter(
        (match) => match.entrants.every((entrant) => entrant.kind !== 'bye') && !match.playable,
      ).length;
      return {
        name: matches[0]?.roundName ?? '',
        playable,
        waiting,
        // Every match of the round played: it starts minimized.
        complete:
          waiting === 0 && playable.length > 0 && playable.every((match) => match.summary.finished),
      };
    })
    // While searching or filtering by state, only the rounds with matches found.
    .filter((round) => round.playable.length > 0 || (!filtering && round.waiting > 0));
  // Rounds opened or closed by hand; the others follow whether they are complete.
  const [opened, setOpened] = useState<Partial<Record<string, boolean>>>({});

  return (
    <section aria-labelledby="knockout-matches" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h3 id="knockout-matches" className="text-lg font-semibold">
          Partidos de llaves
        </h3>
        <span className="text-sm text-neutral-400 tabular-nums">
          {knockout.played} de {knockout.playable} jugados
        </span>
      </div>

      {rounds.length === 0 && (
        <p className="rounded-3xl border border-dashed border-white/15 px-5 py-8 text-center text-sm text-neutral-400">
          {emptyText({ searching, matchId, query, state })}
        </p>
      )}

      {rounds.map((round) => {
        // A search or a state filter always shows what it found.
        const open = opened[round.name] ?? (!round.complete || filtering);
        return (
          <div key={round.name} className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <h4 className="flex items-center gap-2 font-display font-semibold text-neutral-200">
                {round.name}
                {round.complete && (
                  <span className="rounded-md bg-secondary-500/15 px-2 py-0.5 text-xs font-medium text-secondary-300">
                    Terminada
                  </span>
                )}
              </h4>
              {round.waiting > 0 && (
                <span className="text-xs text-neutral-500">
                  {round.waiting} {round.waiting === 1 ? 'partido espera' : 'partidos esperan'} a
                  sus jugadores
                </span>
              )}
              {round.playable.length > 0 && (
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => {
                    setOpened((current) => ({ ...current, [round.name]: !open }));
                  }}
                  className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-neutral-400 hover:bg-neutral-800 hover:text-white"
                >
                  <ChevronDown
                    className={`size-3.5 transition-transform ${open ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                  {open
                    ? 'Ocultar'
                    : `Ver ${String(round.playable.length)} ${round.playable.length === 1 ? 'partido' : 'partidos'}`}
                </button>
              )}
            </div>
            {open && round.playable.length > 0 && (
              <ol className="grid animate-unfold grid-cols-1 gap-4 xl:grid-cols-2">
                {round.playable.map((match) => {
                  const [a, b] = match.entrants;
                  if (a.kind !== 'player' || b.kind !== 'player') return null;
                  const label =
                    match === thirdPlace
                      ? match.roundName
                      : `${match.roundName} · ${String(match.index + 1)}`;
                  const id = matchNumber(knockout, match.round, match.index);
                  return (
                    <ScoreCard
                      key={`${String(match.round)}-${String(match.index)}`}
                      highlightBib={searchedBib}
                      header={
                        <>
                          <span
                            title={`ID del partido: ${String(id)}`}
                            className={`rounded-md px-2 py-0.5 font-display text-sm font-bold tabular-nums ${
                              id === searchedId
                                ? 'bg-yellow-300 text-neutral-950 ring-2 ring-yellow-300/40'
                                : 'bg-neutral-800 text-white'
                            }`}
                          >
                            #{id}
                          </span>
                          <span className="rounded-md bg-primary-500/15 px-2 py-0.5 font-display text-sm font-bold text-primary-300">
                            {label}
                          </span>
                          <MatchScheduleControl
                            schedule={match.schedule}
                            ownSchedule={match.ownSchedule}
                            label={`Partido #${String(id)} · ${label}`}
                            defaultDate={settings.startDate}
                            tables={settings.tables}
                            readOnly={readOnly}
                            onSave={(schedule) =>
                              onSchedule(
                                { phase: 'knockout', round: match.round, matchIndex: match.index },
                                schedule,
                              )
                            }
                          />
                          <PrintLink
                            compact
                            competition={competition}
                            path={`partido/${String(match.round)}/${String(match.index)}`}
                            label={`Imprimir planilla del partido #${String(id)}`}
                          />
                        </>
                      }
                      caption={
                        match === thirdPlace
                          ? 'Partido por el 3.er puesto'
                          : `${match.roundName}, partido ${String(match.index + 1)}`
                      }
                      sides={[{ player: a.player }, { player: b.player }]}
                      match={match}
                      walkoverText={knockoutWalkoverText(settings)}
                      lockedReason={match.locked ? LOCKED_MATCH : undefined}
                      readOnly={readOnly}
                      scoring={settings.scoring}
                      onSet={(setIndex, side, value) => {
                        onSet(match.round, match.index, setIndex, side, value);
                      }}
                      onScore={(side, value) => {
                        onScore(match.round, match.index, side, value);
                      }}
                      onWalkover={(absent) => {
                        onWalkover(match.round, match.index, absent);
                      }}
                      cards={match.cards}
                      onCards={(side, cards) => {
                        onCards(
                          { phase: 'knockout', round: match.round, matchIndex: match.index },
                          side,
                          cards,
                        ).catch((error: unknown) => {
                          toast.error(
                            'No se pudieron guardar las tarjetas',
                            error instanceof ApiError ? error.message : undefined,
                          );
                        });
                      }}
                    />
                  );
                })}
              </ol>
            )}
          </div>
        );
      })}
    </section>
  );
}

const RULES = [
  'Los primeros de grupo son cabezas de serie: 1.º G1 arriba del todo, 1.º G2 abajo del todo, 1.º G3 y G4 al centro, y así sucesivamente.',
  'Los segundos se sortean en la mitad opuesta a su primero: si el 1.º del grupo va arriba, su 2.º va abajo. Solo pueden cruzarse en la final.',
  'Si los clasificados no llenan el cuadro, los mejores primeros pasan directo (bye).',
  'Los primeros de la misma delegación van lo más lejos posible: en mitades distintas y, si hay más, en cuartos distintos.',
  'En la primera ronda se evita que se crucen jugadores de la misma delegación (los independientes o sin delegación no cuentan).',
  'Se sortea cuando terminan todos los grupos: así se conocen los clasificados y sus delegaciones.',
];

function QualifierList({
  title,
  place,
  qualifiers,
  positionOf,
  size,
}: {
  title: string;
  place: 1 | 2;
  /** Bracket size, to tell whether a position goes top or bottom. */
  size: number;
  /** Per group: 1st, 2nd… once decided (null while pending), as computed by the server. */
  qualifiers: (Player | null)[][];
  positionOf: (place: 1 | 2, groupIndex: number) => number | null;
}) {
  return (
    <section className="overflow-hidden rounded-3xl border border-white/10 bg-neutral-900/45">
      <h3 className="border-b border-white/10 px-5 py-3 font-semibold">{title}</h3>
      <ul className="divide-y divide-neutral-800/60">
        {qualifiers.map((places, groupIndex) => {
          const player = places[place - 1] ?? null;
          const position = positionOf(place, groupIndex);
          return (
            <li key={groupIndex} className="flex items-center gap-3 px-5 py-2.5 text-sm">
              <span
                className={`w-14 shrink-0 rounded px-1.5 py-0.5 text-center font-display text-[11px] font-bold ${
                  place === 1
                    ? 'bg-primary-500/20 text-primary-200'
                    : 'bg-neutral-700 text-neutral-200'
                }`}
              >
                {place}.º G{groupIndex + 1}
              </span>
              {player ? (
                <span className="flex min-w-0 flex-1 items-center gap-2">
                  <PlayerBib value={player.bib} />
                  <span className="truncate text-neutral-100">{player.name}</span>
                </span>
              ) : (
                <span className="flex-1 text-xs text-neutral-500 italic">Pendiente</span>
              )}
              <span className="flex shrink-0 items-center gap-1 text-xs text-neutral-500 tabular-nums">
                {position === null ? (
                  '—'
                ) : (
                  <>
                    <HalfArrow position={position} size={size} />
                    Pos. {position}
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Who qualified from each group (1.º, and 2.º when two go through) and where they sit. */
function QualifierLists({
  qualifiers,
  positionOf,
  size,
  both,
}: {
  qualifiers: (Player | null)[][];
  positionOf: (place: 1 | 2, groupIndex: number) => number | null;
  size: number;
  /** Two per group qualify: the 2nd places too. */
  both: boolean;
}) {
  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      <QualifierList
        title="Primeros de grupo"
        place={1}
        qualifiers={qualifiers}
        positionOf={positionOf}
        size={size}
      />
      {both && (
        <QualifierList
          title="Segundos de grupo"
          place={2}
          qualifiers={qualifiers}
          positionOf={positionOf}
          size={size}
        />
      )}
    </div>
  );
}

export function BracketsPage() {
  const {
    view,
    canEdit,
    drawKnockout,
    moveKnockoutSlot,
    updateKnockoutSet,
    updateKnockoutScore,
    setKnockoutWalkover,
    setSchedule,
    setCards,
  } = useOutletContext<Tournament>();
  const { players, knockout, settings } = view;
  const groups = view.groupStage?.groups;
  const [editing, setEditing] = useState(false);
  const [printingMatch, setPrintingMatch] = useState(false);
  const [confirmingRedraw, setConfirmingRedraw] = useState(false);
  const { slug = '' } = useParams();
  // Minimized by hand: the whole section (qualifiers and bracket) or only the qualifiers.
  // Everything opens again after each draw.
  const [hidden, setHidden] = useState({ section: false, qualifiers: false });
  const toggle = (part: keyof typeof hidden) => {
    setHidden((current) => ({ ...current, [part]: !current[part] }));
  };
  // Search of the knockout matches: a match number, a player's Nr. or name.
  const [matchQuery, setMatchQuery] = useState('');
  // State of the knockout matches shown (as in Partidos).
  const [matchState, setMatchState] = useState<StateFilter>('todos');
  const draw = () => {
    setHidden({ section: false, qualifiers: false });
    drawKnockout();
  };

  // Manual bracket: start from a seeded draw and adjust positions by hand.
  const buildManually = () => {
    if (!knockout) draw();
    setEditing(true);
  };

  if (!groups) {
    return (
      <div className="flex flex-col gap-6">
        <SectionHeader title="Llaves" text="Cuadro principal de eliminación directa." />
        <EmptyState
          icon={Network}
          title="Primero sortea los grupos"
          text={
            settings.qualifiersPerGroup === 1
              ? 'Las llaves se arman con el 1.º de cada grupo.'
              : 'Las llaves se arman con los 2 primeros de cada grupo.'
          }
        >
          <ButtonLink to="../grupos" relative="path" variant="soft">
            Ir a grupos
          </ButtonLink>
        </EmptyState>
      </div>
    );
  }

  // A single group has no knockout: its table is the final result.
  if (view.singleGroup) {
    return (
      <div className="flex flex-col gap-6">
        <SectionHeader title="Llaves" text="Cuadro principal de eliminación directa." />
        <EmptyState
          icon={Network}
          title="Grupo único: no hay llaves"
          text="Con un solo grupo, la tabla del grupo es el resultado final de esta competencia. Al jugar todos sus partidos queda la clasificación."
        >
          <ButtonLink to="../clasificacion" relative="path" variant="soft">
            Ver clasificación
          </ButtonLink>
        </EmptyState>
      </div>
    );
  }

  const qualifiers = groups.map((group) => group.qualifiers);
  const size = knockout?.size ?? view.groupStage?.knockoutSize ?? 2;

  const describe = (slot: BracketSlot): SlotInfo => {
    if (slot.kind === 'bye') return { label: 'Bye', place: null, player: null };
    const player = qualifiers[slot.groupIndex]?.[slot.place - 1] ?? null;
    return {
      label: `${String(slot.place)}.º G${String(slot.groupIndex + 1)}`,
      place: slot.place,
      player: player ? { name: player.name, delegation: player.delegation, bib: player.bib } : null,
    };
  };

  // Manual bracket by Nr.: find which qualifier slot (1.º/2.º of a group) the player holds.
  const resolveBib = (bib: number): BibResolution => {
    const player = players.find((candidate) => candidate.bib === bib);
    if (!player) return { error: `No hay ningún jugador con el Nr. ${String(bib)}.` };
    const groupIndex = groups.findIndex((group) =>
      group.players.some((candidate) => candidate.id === player.id),
    );
    if (groupIndex === -1) return { error: `${player.name} no está en ningún grupo.` };
    const group = groups[groupIndex];
    const groupName = `Grupo ${group.name}`;
    const place = group.qualifiers.findIndex((qualifier) => qualifier?.id === player.id);
    if (place === 0 || place === 1) {
      return { slot: { kind: 'qualifier', place: place === 0 ? 1 : 2, groupIndex } };
    }
    if (!group.complete) {
      return {
        error: `El ${groupName} aún no termina: elige el puesto de ${player.name} en la lista.`,
      };
    }
    if (group.qualificationPending) {
      return {
        error: `El ${groupName} tiene un empate sin resolver: elige el puesto en la lista.`,
      };
    }
    return { error: `${player.name} no clasificó (${groupName}).` };
  };

  const positionOf = (place: 1 | 2, groupIndex: number): number | null => {
    if (!knockout) return null;
    const index = knockout.slots.findIndex(
      (slot) => slot.kind === 'qualifier' && slot.place === place && slot.groupIndex === groupIndex,
    );
    return index === -1 ? null : index + 1;
  };

  const decided = qualifiers.flat().filter((player) => player !== null).length;
  const total = groups.length * settings.qualifiersPerGroup;
  // The bracket is drawn once every group is over and its qualifiers are decided: only then
  // is it known who is 1.º and 2.º, and of which delegation (the server checks it too).
  const pending = groups.find((group) => !group.complete || group.qualificationPending);
  const notReady = pending
    ? pending.complete
      ? `El Grupo ${pending.name} tiene un empate sin resolver en los clasificados.`
      : `Faltan partidos de grupo (Grupo ${pending.name}: ${String(pending.finished)} de ${String(pending.total)}).`
    : null;

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title="Llaves"
        text={`Cuadro de ${String(size)} · ${roundName(size).toLowerCase()} · ${String(decided)} de ${String(total)} clasificados definidos.`}
      >
        {/* Once drawn, how many of its matches are played (as in Grupos and Partidos). */}
        {knockout && <PlayedCounter played={knockout.played} total={knockout.playable} />}
        {/* Drawing the bracket: only its organizer. */}
        {canEdit && !knockout && (
          <>
            <Button
              variant="outlined"
              onClick={buildManually}
              disabled={notReady !== null}
              title={notReady ?? undefined}
            >
              <Pencil className="size-4" aria-hidden="true" />
              Armar manualmente
            </Button>
            <Button onClick={draw} disabled={notReady !== null} title={notReady ?? undefined}>
              <Shuffle className="size-4" aria-hidden="true" />
              Sortear llaves
            </Button>
          </>
        )}
      </SectionHeader>

      {/* As in Grupos and Partidos: a note on the left; the actions (icon only: the label goes
          to the tooltip and screen readers) and the search of the knockout matches on the right. */}
      {knockout && (
        <PageToolbar
          start={
            <div className="flex flex-wrap items-center gap-3">
              {!editing && (
                <StateFilterBar
                  state={matchState}
                  counts={countStates(
                    playableMatches(knockout).filter(knockoutSearch(knockout, matchQuery).found),
                  )}
                  onChange={setMatchState}
                />
              )}
              {canEdit && knockout.hasResults && (
                <span className="flex items-center gap-1.5 text-sm text-neutral-400">
                  <Lock className="size-4" aria-hidden="true" />
                  Cuadro cerrado: ya hay resultados
                </span>
              )}
            </div>
          }
          actions={
            <>
              {/* One print button: the whole bracket or match scoresheets. */}
              <PrintMenu
                options={[
                  {
                    label: 'Llaves',
                    description: 'El cuadro completo',
                    onSelect: () => {
                      printInPage(printUrl(slug, view.category, 'llaves/completa'));
                    },
                  },
                  {
                    label: 'Partidos',
                    description: 'Planillas de una ronda o de partidos sueltos',
                    onSelect: () => {
                      setPrintingMatch(true);
                    },
                  },
                ]}
              />
              {/* Editing and redrawing the bracket: only its organizer, before any result. */}
              {canEdit && !knockout.hasResults && !editing && (
                <>
                  <button
                    type="button"
                    onClick={buildManually}
                    title="Editar manualmente"
                    className={iconButtonClass}
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                    <span className="sr-only">Editar manualmente</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmingRedraw(true);
                    }}
                    disabled={notReady !== null}
                    title={notReady ?? 'Volver a sortear llaves'}
                    className={iconButtonClass}
                  >
                    <Shuffle className="size-4" aria-hidden="true" />
                    <span className="sr-only">Volver a sortear llaves</span>
                  </button>
                </>
              )}
            </>
          }
          search={
            editing ? undefined : (
              <GroupFilterBar query={matchQuery} onQueryChange={setMatchQuery} noGroups />
            )
          }
        />
      )}

      {knockout?.champion && (
        <ChampionShowcase
          champion={knockout.champion}
          ranking={view.ranking}
          compact
          note={
            knockout.finished
              ? undefined
              : 'Falta el partido por el 3.er puesto para cerrar la clasificación.'
          }
        >
          {knockout.finished && (
            <ButtonLink
              to="../clasificacion"
              relative="path"
              variant="soft"
              className="h-8 px-3 text-xs"
            >
              Ver clasificación final
            </ButtonLink>
          )}
        </ChampionShowcase>
      )}

      {/* Once drawn: one section with the qualifiers (a subsection that minimizes on its own)
          and the bracket; minimizing the whole section puts the matches first. Before the draw
          (or while editing it by hand), only the qualifiers. */}
      {knockout && !editing ? (
        <section
          aria-labelledby="bracket-section"
          className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-neutral-900/30 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 id="bracket-section" className="font-semibold">
                Cuadro de {knockout.size}
              </h3>
              <p className="text-sm text-neutral-400">
                {hidden.section
                  ? 'Oculto: los partidos de llaves quedan arriba.'
                  : 'Clasificados de cada grupo y el cuadro.'}
              </p>
            </div>
            <Button
              variant="ghost"
              className="h-8 px-3 text-xs"
              aria-expanded={!hidden.section}
              onClick={() => {
                toggle('section');
              }}
            >
              {hidden.section ? (
                <Maximize2 className="size-3.5" aria-hidden="true" />
              ) : (
                <Minimize2 className="size-3.5" aria-hidden="true" />
              )}
              {hidden.section ? 'Mostrar' : 'Ocultar'}
            </Button>
          </div>

          {!hidden.section && (
            <>
              <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-neutral-900/40 p-3">
                <div className="flex items-center justify-between gap-3 px-1">
                  <h4 className="font-display text-sm font-semibold text-neutral-200">
                    Clasificados
                  </h4>
                  <button
                    type="button"
                    aria-expanded={!hidden.qualifiers}
                    onClick={() => {
                      toggle('qualifiers');
                    }}
                    className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-neutral-400 hover:bg-neutral-800 hover:text-white"
                  >
                    <ChevronDown
                      className={`size-3.5 transition-transform ${hidden.qualifiers ? '' : 'rotate-180'}`}
                      aria-hidden="true"
                    />
                    {hidden.qualifiers ? 'Ver clasificados' : 'Ocultar'}
                  </button>
                </div>
                {!hidden.qualifiers && (
                  <div className="animate-unfold">
                    <QualifierLists
                      qualifiers={qualifiers}
                      positionOf={positionOf}
                      size={size}
                      both={settings.qualifiersPerGroup === 2}
                    />
                  </div>
                )}
              </div>
              <Card className="animate-unfold p-5">
                <BracketView draw={knockout} describe={describe} />
              </Card>
            </>
          )}
        </section>
      ) : (
        <QualifierLists
          qualifiers={qualifiers}
          positionOf={positionOf}
          size={size}
          both={settings.qualifiersPerGroup === 2}
        />
      )}

      {knockout && editing && canEdit ? (
        <Card className="p-5">
          <ManualBracketEditor
            draw={knockout}
            describe={describe}
            resolveBib={resolveBib}
            onMove={moveKnockoutSlot}
            onDone={() => {
              setEditing(false);
            }}
          />
        </Card>
      ) : knockout ? (
        <>
          {knockout.warnings.length > 0 && (
            <ul className="flex flex-col gap-1 rounded-xl border border-tertiary-500/40 bg-tertiary-500/10 px-4 py-3 text-sm text-tertiary-200">
              {knockout.warnings.map((warning) => (
                <li key={warning} className="flex items-start gap-2">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  {warning}
                </li>
              ))}
            </ul>
          )}
          <KnockoutMatches
            knockout={knockout}
            settings={settings}
            competition={view.category}
            onSet={updateKnockoutSet}
            onScore={updateKnockoutScore}
            onWalkover={setKnockoutWalkover}
            onSchedule={setSchedule}
            onCards={setCards}
            readOnly={!canEdit}
            query={matchQuery}
            state={matchState}
          />
          {printingMatch && (
            <PrintMatchModal
              competition={view.category}
              knockout={knockout}
              onClose={() => {
                setPrintingMatch(false);
              }}
            />
          )}
          {/* A redraw replaces the whole bracket: asked first. */}
          <Modal
            open={confirmingRedraw}
            onClose={() => {
              setConfirmingRedraw(false);
            }}
            title="¿Volver a sortear las llaves?"
            description="Se arma un cuadro nuevo y se pierden las posiciones actuales, incluidos los cambios hechos a mano."
          >
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="outlined"
                onClick={() => {
                  setConfirmingRedraw(false);
                }}
              >
                Cancelar
              </Button>
              <Button
                onClick={() => {
                  setConfirmingRedraw(false);
                  draw();
                }}
              >
                <Shuffle className="size-4" aria-hidden="true" />
                Volver a sortear
              </Button>
            </div>
          </Modal>
        </>
      ) : (
        <Card className="flex flex-col gap-4">
          <h3 className="font-semibold">Cómo se sortean las llaves</h3>
          <ul className="flex flex-col gap-2 text-sm text-neutral-300">
            {RULES.filter(
              // Only winners qualify: there are no runners-up to place.
              (rule) => settings.qualifiersPerGroup === 2 || !rule.startsWith('Los segundos'),
            ).map((rule) => (
              <li key={rule} className="flex items-start gap-2">
                <Info className="mt-0.5 size-4 shrink-0 text-primary-300" aria-hidden="true" />
                {rule}
              </li>
            ))}
          </ul>
          {!canEdit ? (
            <p className="text-sm text-neutral-400">Las llaves todavía no se han sorteado.</p>
          ) : notReady ? (
            <p className="flex items-start gap-2 rounded-xl border border-tertiary-500/40 bg-tertiary-500/10 px-4 py-3 text-sm text-tertiary-200">
              <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                Las llaves se sortean cuando terminan todos los grupos: así se sabe quién es 1.º y
                2.º de cada uno y se separan los de la misma delegación. {notReady}
              </span>
            </p>
          ) : (
            <p className="text-sm text-neutral-400">
              Los grupos terminaron: ya puedes sortear las llaves. Si prefieres decidir tú cada
              posición, ármalo manualmente.
            </p>
          )}
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              <Button onClick={draw} disabled={notReady !== null}>
                <Shuffle className="size-4" aria-hidden="true" />
                Sortear llaves
              </Button>
              <Button variant="outlined" onClick={buildManually} disabled={notReady !== null}>
                <Pencil className="size-4" aria-hidden="true" />
                Armar manualmente
              </Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
