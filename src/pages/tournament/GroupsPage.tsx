import {
  CalendarDays,
  Info,
  ListOrdered,
  LoaderCircle,
  Pencil,
  Plus,
  Printer,
  Shuffle,
  SkipForward,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useUrlQuery } from '../../features/navigation/useUrlParam.ts';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { ApiError } from '../../api/client.ts';
import {
  isDirectKnockout,
  isTeam,
  isTeamCompetition,
  participantBib,
  participantDelegation,
  participantName,
  participantRanking,
  playsGroupRounds,
  playsRoundRobin,
  ROUND_ROBIN_MAX_PLAYERS,
  teamSize,
  type DrawPreview,
  type GroupRoundsView,
  type GroupView,
  type Participant,
  type Scoring,
} from '../../api/types.ts';
import { Modal } from '../../components/Modal.tsx';
import { Badge } from '../../components/ui/Badge.tsx';
import { SegmentedIndicator } from '../../components/ui/SegmentedIndicator.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { ButtonLink } from '../../components/ui/ButtonLink.tsx';
import { PairsPage } from './PairsPage.tsx';
import { toolButtonClass } from '../../components/ui/buttonStyles.ts';
import { PageToolbar, PlayedCounter } from '../../components/ui/PageToolbar.tsx';
import { Card } from '../../components/ui/Card.tsx';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import { SectionHeader } from '../../components/ui/SectionHeader.tsx';
import {
  groupMatchesQuery,
  groupNumberFromQuery,
  matchesPlayer,
} from '../../features/groupStage/display.ts';
import { drawOrder, revealDuration, revealStep } from '../../features/groupStage/drawOrder.ts';
import { GroupEditor } from '../../features/groupStage/GroupEditor.tsx';
import { prefersReducedMotion } from '../../features/home/useScrollProgress.ts';
import { PrintGroupsModal } from '../../features/print/PrintGroupsModal.tsx';
import { groupPrintOptions, type GroupPrintStart } from '../../features/print/printOptions.ts';
import { printInPage, printUrl } from '../../features/print/printing.ts';
import { SplitButton } from '../../components/ui/SplitButton.tsx';
import { GroupFilterBar } from '../../features/groupStage/GroupFilterBar.tsx';
import { GroupPosition, PlayerBib } from '../../features/groupStage/PlayerBadges.tsx';
import { TieBreakPanel } from '../../features/groupStage/TieBreakPanel.tsx';
import { TieOrderModal } from '../../features/groupStage/TieOrderModal.tsx';
import { seenRowKey, useSeenChanges } from '../../features/tournament/seenStandings.ts';
import type { Tournament } from '../../features/tournament/useTournament.ts';

/** "4 grupos de 4" or "5 grupos: 1 de 4 y 4 de 3". */
function describeSizes(sizes: number[]): string {
  const counts = new Map<number, number>();
  for (const size of sizes) counts.set(size, (counts.get(size) ?? 0) + 1);
  const total = `${String(sizes.length)} ${sizes.length === 1 ? 'grupo' : 'grupos'}`;
  if (counts.size === 1) return `${total} de ${String(sizes[0] ?? 0)}`;
  const parts = [...counts.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([size, count]) => `${String(count)} de ${String(size)}`);
  return `${total}: ${parts.join(' y ')}`;
}

/** Matches of a group where everyone plays everyone once: n(n−1)/2. */
const roundRobinMatches = (players: number) => (players * (players - 1)) / 2;

/** Match order text, e.g. "1-3, 2-4, 1-2, 3-4, 1-4, 2-3". */
function orderText(pairs: [number, number][]): string {
  return pairs.map(([a, b]) => `${String(a + 1)}-${String(b + 1)}`).join(', ');
}

/* ---------- Before the draw ---------- */

function DrawSetup({
  tournament,
  onDrawn,
  initialSize,
  onCancel,
}: {
  tournament: Tournament;
  /** Called once the server has drawn the groups. */
  onDrawn?: () => void;
  initialSize: number;
  /** Present when redrawing: goes back to the current groups without changes. */
  onCancel?: () => void;
}) {
  const { view, previewDraw, drawGroups } = tournament;
  const { minGroupSize, maxGroupSize, qualifiersPerGroup, seeded } = view.settings;
  const sizeOptions = Array.from(
    { length: maxGroupSize - minGroupSize + 1 },
    (_, index) => minGroupSize + index,
  );
  const [groupSize, setGroupSize] = useState(initialSize);
  // Sizes, seeds and match order for the chosen size, as the server will draw them.
  const [preview, setPreview] = useState<DrawPreview | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Equipos draws its teams; Individual, its players.
  const teams = isTeamCompetition(view.competition);
  const playerCount = teams ? view.teams.length : view.players.length;
  const nouns = teams ? 'equipos' : 'jugadores';
  // «Grupos sucesivos»: this is the 1st round; its 1st and 2nd go on to the next one.
  const byRounds = playsGroupRounds(view.settings.format, view.competition);
  // «Todos contra todos»: one group with everyone (no size to choose).
  const roundRobin = playsRoundRobin(view.settings.format, view.competition);
  // …of 20 players at most: with more, the draw is refused.
  const tooMany = roundRobin && playerCount > ROUND_ROBIN_MAX_PLAYERS;

  useEffect(() => {
    let active = true;
    previewDraw(groupSize).then(
      (result) => {
        if (active) setPreview(result);
      },
      (failure: unknown) => {
        if (active) setError(failure instanceof ApiError ? failure.message : 'Error inesperado.');
      },
    );
    return () => {
      active = false;
    };
    // previewDraw is recreated on every render; the preview only depends on the size and
    // on how many players are registered.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupSize, playerCount]);

  // Everyone against everyone: the server makes one group whatever size was asked for.
  const current = roundRobin || preview?.groupSize === groupSize ? preview : null;

  return (
    <div className="page-stack">
      <SectionHeader
        title={onCancel ? `Volver a sortear ${roundRobin ? 'el grupo' : 'grupos'}` : 'Grupos'}
        text={
          onCancel
            ? roundRobin
              ? 'Se sortea de nuevo el orden de los jugadores en el grupo. El grupo actual se reemplaza solo al sortear.'
              : `Elige de nuevo los ${nouns} por grupo. Los grupos actuales se reemplazan solo al sortear.`
            : byRounds
              ? 'Sortea la 1.ª ronda de grupos. El 1.º y el 2.º de cada grupo pasan a la siguiente ronda, hasta el grupo final.'
              : roundRobin
                ? 'Todos contra todos: un solo grupo con todos los jugadores. Su tabla da el puesto de cada uno.'
                : 'Sortea los grupos para empezar la fase de grupos.'
        }
      />

      <Card className="flex flex-col gap-6">
        {!roundRobin && (
          <div>
            <h3 className="title-card">{teams ? 'Equipos' : 'Jugadores'} por grupo</h3>
            <p className="mt-1 text-sm text-neutral-400">
              Ningún grupo pasa de este tamaño: si no da exacto, algunos quedan con uno menos (y
              solo si eso dejara grupos de menos de {minGroupSize}, alguno queda con uno más).
            </p>
            <div
              role="group"
              aria-label={`${teams ? 'Equipos' : 'Jugadores'} por grupo`}
              className="mt-3 flex flex-wrap gap-2"
            >
              {sizeOptions.map((size) => (
                <button
                  key={size}
                  type="button"
                  aria-pressed={groupSize === size}
                  onClick={() => {
                    setGroupSize(size);
                  }}
                  className={`size-11 rounded-full font-poster text-lg transition-colors ${
                    groupSize === size
                      ? 'bg-primary-600 text-white shadow-lg shadow-primary-600/30'
                      : 'border border-white/10 text-neutral-300 hover:border-white/30 hover:text-white'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          {(roundRobin
            ? [
                ['Jugadores', String(playerCount)],
                ['Grupo', 'Único'],
                ['Partidos', String(roundRobinMatches(playerCount))],
              ]
            : [
                [teams ? 'Equipos' : 'Jugadores', String(playerCount)],
                ['Grupos', current ? describeSizes(current.sizes) : '…'],
                ['Clasifican', `${String(byRounds ? 2 : qualifiersPerGroup)} por grupo`],
              ]
          ).map(([label, value]) => (
            <div
              key={label}
              className="rounded-2xl border border-white/10 bg-neutral-950/30 px-5 py-4"
            >
              <p className="font-display text-xs font-semibold tracking-[0.18em] text-neutral-500 uppercase">
                {label}
              </p>
              <p className="mt-1 font-poster text-3xl tracking-tight text-white uppercase">
                {value}
              </p>
            </div>
          ))}
        </div>

        <div>
          <h3 className="title-card">Cabezas de serie</h3>
          <p className="mt-1 text-sm text-neutral-400">
            {roundRobin ? (
              seeded ? (
                <>
                  El mejor del ranking es el jugador 1 del grupo; el resto sigue en orden de ranking
                  (los que no tienen, al final y al azar).
                </>
              ) : (
                <>
                  Desactivadas en Configuración: el orden de los jugadores en el grupo es al azar.
                </>
              )
            ) : seeded && teams ? (
              <>
                Los {current?.groupCount ?? '…'} mejores equipos por ranking (la suma del de sus{' '}
                {teamSize(view.settings.teamSystem).positions} mejores jugadores) encabezan un grupo
                cada uno. El resto se reparte en serpiente por ranking, separando a los de la misma
                delegación cuando se puede.
              </>
            ) : seeded ? (
              <>
                Los {current?.groupCount ?? '…'} primeros del ranking encabezan un grupo cada uno
                (jugador 1 del grupo). El resto se reparte en serpiente por ranking: la fila
                siguiente va del último grupo al primero, la otra del primero al último, y así. Los
                de la misma delegación cambian de grupo con otro de su misma fila cuando se puede.
              </>
            ) : (
              <>
                Desactivadas en Configuración: todos los {nouns} se reparten al azar, sin mirar el
                ranking, separando a los de la misma delegación siempre que se pueda.
              </>
            )}
          </p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {(roundRobin ? [] : (current?.seeds ?? [])).map((player, index) => (
              <li
                key={player.id}
                className="flex items-center gap-3 rounded-xl border border-white/10 px-4 py-3"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-tertiary-500/15 font-display font-bold text-tertiary-300">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-medium text-white">{participantName(player)}</p>
                  <p className="text-xs text-neutral-500">
                    Grupo {index + 1} · ranking{' '}
                    {participantRanking(player, teamSize(view.settings.teamSystem).positions) ??
                      '—'}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4 border-t border-white/10 pt-5">
          {tooMany ? (
            <p role="alert" className="max-w-prose text-sm font-medium text-tertiary-300">
              En «Todos contra todos» juegan hasta {ROUND_ROBIN_MAX_PLAYERS} jugadores y en esta
              categoría hay {playerCount}: quita inscritos o usa otro formato en Configuración.
            </p>
          ) : roundRobin ? (
            <p className="max-w-prose text-sm text-neutral-400">
              Al sortear se generan los {roundRobinMatches(playerCount)} partidos, ronda por ronda:
              en cada ronda cada jugador juega una vez (con un número impar, uno descansa).
            </p>
          ) : (
            <div className="text-sm text-neutral-400">
              <p>Al sortear se generan los partidos de cada grupo en este orden:</p>
              <ul className="mt-1 flex flex-col gap-0.5">
                {(current?.orders ?? []).map(({ size, pairs }) => (
                  <li key={size}>
                    <span className="font-medium text-neutral-200">Grupo de {size}:</span>{' '}
                    {orderText(pairs)}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {onCancel && (
              <Button variant="ghost" onClick={onCancel}>
                Cancelar
              </Button>
            )}
            <Button
              disabled={drawing || !current || tooMany}
              onClick={() => {
                setDrawing(true);
                setError(null);
                drawGroups(groupSize).then(
                  () => {
                    setDrawing(false);
                    onDrawn?.();
                  },
                  (failure: unknown) => {
                    setDrawing(false);
                    setError(failure instanceof ApiError ? failure.message : 'Error inesperado.');
                  },
                );
              }}
            >
              {drawing ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Shuffle className="size-4" aria-hidden="true" />
              )}
              {roundRobin ? 'Sortear grupo' : 'Sortear grupos'}
            </Button>
          </div>
        </div>
        {error && (
          <p role="alert" className="text-sm text-red-300">
            {error}
          </p>
        )}
      </Card>
    </div>
  );
}

/* ---------- After the draw: group matrix ---------- */

/** Result of the player in `row` against the one in `col` (positions inside the group). */
function ResultCell({ group, row, col }: { group: GroupView; row: number; col: number }) {
  const match = group.matches.find(
    ({ players: [a, b] }) => (a === row && b === col) || (a === col && b === row),
  );
  if (!match) return null;
  const { summary } = match;
  if (!summary.finished) return <span className="text-neutral-700">·</span>;

  const side = match.players[0] === row ? 0 : 1;
  const mine = summary.sets[side];
  const theirs = summary.sets[side === 0 ? 1 : 0];
  const won = mine > theirs;
  return (
    <span className="flex flex-col items-center leading-tight">
      <span
        className={`font-display font-semibold tabular-nums ${won ? 'text-white' : 'text-neutral-500'}`}
      >
        {mine}-{theirs}
      </span>
      {summary.walkover ? (
        <span
          title={won ? 'Ganó por W.O. (el rival no se presentó)' : 'No se presentó (W.O.)'}
          className="font-display text-[10px] font-bold text-tertiary-400"
        >
          W.O.
        </span>
      ) : (
        <span className="text-[9px] tracking-tighter whitespace-nowrap text-neutral-500 tabular-nums">
          {match.notation[side].replaceAll(', ', ',')}
        </span>
      )}
    </span>
  );
}

function GroupMatrix({
  group,
  groupIndex,
  groups,
  players,
  teams,
  seedIds,
  qualifiersPerGroup,
  scoring,
  minSize,
  maxSize,
  query,
  canEdit,
  onSavePlayers,
  onSetTieOrder,
  seenKey,
  revealDelays,
  finalGroup = false,
  roundRobin = false,
  nextLabel,
}: {
  /** «Grupos sucesivos»: the final group (it decides the podium; nobody goes on from it). */
  finalGroup?: boolean;
  /** «Todos contra todos»: the only group, its table gives every player's place. */
  roundRobin?: boolean;
  /** «Grupos sucesivos»: where its 1st and 2nd go ("la 2.ª ronda", "el grupo final"). */
  nextLabel?: string;
  /** The organizer: can edit the group's players. */
  canEdit: boolean;
  /** Names the table for what was last seen of it (see seenStandings). */
  seenKey: string;
  /** Right after the draw: when each row appears, in ms, by participant id. */
  revealDelays: Map<string, number> | null;
  group: GroupView;
  groupIndex: number;
  groups: GroupView[];
  /** Every registered player, to look them up by Nr. when editing (Equipos: its teams). */
  players: Participant[];
  /** Equipos: the group holds teams. */
  teams: boolean;
  /** Ids of the seeded players (top of the ranking, one per group). */
  seedIds: string[];
  qualifiersPerGroup: number;
  scoring: Scoring;
  minSize: number;
  maxSize: number;
  /** Player search text; matching names are highlighted. */
  query: string;
  onSavePlayers: (playerIds: string[]) => Promise<void>;
  /** Sets the order drawn for a tie nothing breaks; left out once it can't change. */
  onSetTieOrder?: (playerIds: string[]) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [orderingTie, setOrderingTie] = useState(false);
  // Table, tie-breaks and qualification are computed by the server.
  const { rows: standings, ties } = group.table;
  const { finished, total, complete, qualificationPending } = group;
  const qualified = group.qualifiers.filter((player) => player !== null);

  // A tie of 3+ players in a finished group is flagged in orange with its calculation.
  const multiTie = complete ? ties.find((tie) => tie.players.length >= 3) : undefined;
  const tiedIds = new Set(multiTie?.players.map((entry) => entry.row.player.id));

  // Since the table was last seen: a row whose place changed blinks once, and one that made
  // the knockout for the first time gets a green sweep. The rows stay in draw order.
  const qualifiedIds = new Set(qualified.map((player) => player.id));
  const changes = useSeenChanges(
    seenKey,
    standings.map((row, line) => ({
      id: row.player.id,
      place: row.played > 0 ? `${String(row.position)}${row.tieUnresolved ? '?' : ''}` : null,
      line,
      qualified: qualifiedIds.has(row.player.id),
    })),
  );

  return (
    <section
      aria-labelledby={`group-${group.name}`}
      className={`overflow-hidden rounded-3xl border bg-neutral-900/45 ${
        multiTie ? 'border-tertiary-500/70 ring-1 ring-tertiary-500/30' : 'border-white/10'
      }`}
    >
      <header className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
        <h3
          id={`group-${group.name}`}
          className="font-poster text-2xl tracking-normal text-white uppercase"
        >
          {finalGroup ? 'Grupo final' : `Grupo ${group.name}`}
        </h3>
        {finalGroup && <span className="text-xs text-neutral-500">Grupo {group.name}</span>}
        <span className="ml-auto" />
        {canEdit && !editing && (
          <button
            type="button"
            onClick={() => {
              setEditing(true);
            }}
            aria-label={`Editar ${teams ? 'equipos' : 'jugadores'} del grupo ${group.name}`}
            className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-neutral-400 hover:bg-neutral-800 hover:text-white"
          >
            <Pencil className="size-3.5" aria-hidden="true" />
            Editar
          </button>
        )}
        {editing ? (
          <Badge tone="primary">Editando</Badge>
        ) : multiTie ? (
          <Badge tone="tertiary">
            {multiTie.players.length === 3
              ? 'Triple empate'
              : `Empate de ${String(multiTie.players.length)}`}
          </Badge>
        ) : complete ? (
          <Badge tone="secondary">Completo</Badge>
        ) : (
          <Badge>
            {finished} de {total} {teams ? 'encuentros' : 'partidos'}
          </Badge>
        )}
      </header>

      {editing ? (
        <div className="border-t border-white/10">
          <GroupEditor
            group={group}
            groupIndex={groupIndex}
            groups={groups}
            players={players}
            teams={teams}
            minSize={minSize}
            maxSize={maxSize}
            onSave={async (playerIds) => {
              await onSavePlayers(playerIds);
              setEditing(false);
            }}
            onCancel={() => {
              setEditing(false);
            }}
          />
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table
              className="w-full table-fixed text-sm"
              // Player column keeps ~13rem for name + badges; one 3.75rem column per rival.
              style={{ minWidth: `${String(13 + group.players.length * 3.75 + 5)}rem` }}
            >
              <caption className="sr-only">
                Resultados del grupo {group.name}: cada fila es un {teams ? 'equipo' : 'jugador'} y
                cada columna su rival
              </caption>
              <thead>
                <tr className="border-y border-white/10 font-display text-xs text-neutral-500">
                  <th scope="col" className="py-2 pl-4 text-left font-medium">
                    {teams ? 'Equipo' : 'Jugador'}
                  </th>
                  {group.players.map((player, index) => (
                    <th
                      key={player.id}
                      scope="col"
                      className="w-[3.75rem] py-2 text-center font-medium"
                    >
                      <abbr title={`Contra ${participantName(player)}`} className="no-underline">
                        {index + 1}
                      </abbr>
                    </th>
                  ))}
                  <th scope="col" className="w-9 py-2 text-center font-medium">
                    Pts
                  </th>
                  <th scope="col" className="w-11 py-2 pr-2 text-right font-medium">
                    <abbr title="Posición" className="no-underline">
                      Pos.
                    </abbr>
                  </th>
                </tr>
              </thead>
              <tbody>
                {standings.map((row, rowIndex) => {
                  const qualifies =
                    row.played > 0 &&
                    row.position <= qualifiersPerGroup &&
                    !(qualificationPending && row.tieUnresolved);
                  const inTie = tiedIds.has(row.player.id);
                  const revealDelay = revealDelays?.get(row.player.id);
                  return (
                    <tr
                      key={seenRowKey(row.player.id, changes)}
                      className={`border-b border-neutral-800/60 ${
                        changes.changed.has(row.player.id) ? 'row-blink' : ''
                      } ${changes.qualified.has(row.player.id) ? 'row-qualify' : ''} ${
                        revealDelay === undefined ? '' : 'animate-pop'
                      }`}
                      style={
                        revealDelay === undefined
                          ? undefined
                          : { animationDelay: `${String(revealDelay)}ms` }
                      }
                    >
                      <th
                        scope="row"
                        className={`border-l-2 py-2 pr-1 pl-3 text-left font-normal ${
                          qualifies ? 'border-secondary-500' : 'border-transparent'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-1.5">
                          <GroupPosition value={row.number} />
                          {!isTeam(row.player) && <PlayerBib value={participantBib(row.player)} />}
                          <span className="flex min-w-0 flex-col leading-tight">
                            <span className="flex min-w-0 items-center gap-1.5">
                              <span
                                className={`truncate ${
                                  query.trim() && matchesPlayer(row.player, query)
                                    ? 'rounded bg-tertiary-500/20 px-1 font-semibold text-tertiary-200'
                                    : 'text-neutral-100'
                                }`}
                                title={participantName(row.player)}
                              >
                                {participantName(row.player)}
                              </span>
                              {seedIds.includes(row.player.id) && (
                                <span
                                  title="Cabeza de serie"
                                  className="shrink-0 rounded bg-tertiary-500/15 px-1 font-display text-[10px] font-bold text-tertiary-300"
                                >
                                  CS
                                </span>
                              )}
                            </span>
                            <span
                              className="truncate text-xs text-neutral-500"
                              title={participantDelegation(row.player)}
                            >
                              {participantDelegation(row.player)}
                            </span>
                          </span>
                        </span>
                      </th>
                      {group.players.map((player, colIndex) => (
                        <td
                          key={player.id}
                          className={`h-12 border-l border-neutral-800/60 text-center ${
                            colIndex === rowIndex ? 'bg-neutral-800/70' : ''
                          }`}
                        >
                          {colIndex !== rowIndex && (
                            <ResultCell group={group} row={rowIndex} col={colIndex} />
                          )}
                        </td>
                      ))}
                      <td className="border-l border-neutral-800/60 text-center font-display font-bold text-white tabular-nums">
                        {row.points}
                      </td>
                      <td className="py-2 pr-2 text-right">
                        {row.played > 0 ? (
                          <span
                            title={
                              row.tieUnresolved
                                ? 'Empate sin resolver: definir por sorteo'
                                : inTie
                                  ? 'Posición definida por desempate'
                                  : undefined
                            }
                            className={`inline-block min-w-8 rounded-md px-1.5 py-0.5 text-center font-display text-xs font-semibold ${
                              inTie
                                ? 'bg-tertiary-500/20 text-tertiary-300'
                                : qualifies
                                  ? 'bg-secondary-500/15 text-secondary-400'
                                  : 'bg-neutral-800 text-neutral-400'
                            }`}
                          >
                            {row.position}.º{row.tieUnresolved ? '?' : ''}
                          </span>
                        ) : (
                          <span className="text-neutral-500">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {multiTie && (
            <div className="pt-3">
              <TieBreakPanel
                tie={multiTie}
                scoring={scoring}
                onDefineOrder={
                  onSetTieOrder
                    ? () => {
                        setOrderingTie(true);
                      }
                    : undefined
                }
              />
            </div>
          )}
          {orderingTie && multiTie && onSetTieOrder && (
            <TieOrderModal
              groupName={group.name}
              tie={multiTie}
              qualifiersPerGroup={qualifiersPerGroup}
              onSave={onSetTieOrder}
              onClose={() => {
                setOrderingTie(false);
              }}
            />
          )}

          <footer className="flex items-center gap-2 px-5 py-3 text-sm">
            {roundRobin ? (
              qualificationPending ? (
                <span className="font-medium text-tertiary-300">
                  Puestos pendientes: hay un empate sin resolver. Define el orden del sorteo arriba.
                </span>
              ) : complete ? (
                <>
                  <Trophy className="size-4 shrink-0 text-tertiary-300" aria-hidden="true" />
                  <span className="text-neutral-300">
                    Campeón:{' '}
                    <span className="font-medium text-white">
                      {participantName(
                        standings.find((row) => row.position === 1)?.player ?? group.players[0],
                      )}
                    </span>
                    . La tabla da el puesto de cada jugador.
                  </span>
                </>
              ) : (
                <span className="text-neutral-500">
                  Faltan {total - finished} partidos para definir los puestos.
                </span>
              )
            ) : finalGroup ? (
              qualificationPending ? (
                <span className="font-medium text-tertiary-300">
                  Podio pendiente: hay un empate sin resolver. Define el orden del sorteo arriba.
                </span>
              ) : complete ? (
                <>
                  <Trophy className="size-4 shrink-0 text-tertiary-300" aria-hidden="true" />
                  <span className="text-neutral-300">
                    Campeón:{' '}
                    <span className="font-medium text-white">
                      {participantName(
                        standings.find((row) => row.position === 1)?.player ?? group.players[0],
                      )}
                    </span>
                    . El 3.º y el 4.º comparten el bronce.
                  </span>
                </>
              ) : (
                <span className="text-neutral-500">
                  Faltan {total - finished} partidos para definir el podio.
                </span>
              )
            ) : qualificationPending ? (
              <span className="font-medium text-tertiary-300">
                Clasificación pendiente: el empate decide quién pasa. Define el orden del sorteo
                arriba para que clasifiquen.
              </span>
            ) : complete ? (
              <>
                <Trophy className="size-4 shrink-0 text-secondary-400" aria-hidden="true" />
                <span className="text-neutral-300">
                  {nextLabel ? `Pasan a ${nextLabel}:` : 'Clasifican:'}{' '}
                  <span className="font-medium text-white">
                    {qualified.map((player) => participantName(player)).join(' y ')}
                  </span>
                </span>
              </>
            ) : (
              <span className="text-neutral-500">
                Faltan {total - finished} {teams ? 'encuentros' : 'partidos'} para definir los
                clasificados.
              </span>
            )}
          </footer>
        </>
      )}
    </section>
  );
}

/**
 * «Grupos sucesivos»: which round is shown, and the next one, drawn once every group of the
 * last round has its 1st and 2nd decided.
 */
function RoundsBar({
  rounds,
  shown,
  onShow,
  canEdit,
  groups,
  error,
  onDraw,
}: {
  rounds: GroupRoundsView;
  /** Number of the round shown. */
  shown: number | null;
  onShow: (round: number) => void;
  canEdit: boolean;
  groups: GroupView[];
  error: string | null;
  onDraw: () => Promise<void>;
}) {
  const [drawing, setDrawing] = useState(false);
  const last = rounds.rounds.at(-1);
  const { next } = rounds;
  const lastGroups = last ? groups.slice(last.first, last.first + last.count) : [];
  const decided = lastGroups.filter(
    (group) => group.qualifiers.length > 0 && group.qualifiers.every((player) => player !== null),
  ).length;
  const labelOf = (round: GroupRoundsView['rounds'][number]) =>
    round.final ? 'Grupo final' : round.name;

  return (
    <div className="flex flex-col gap-3">
      {rounds.rounds.length > 1 && (
        <div
          role="radiogroup"
          aria-label="Ronda de grupos"
          className="relative flex w-fit max-w-full flex-wrap gap-0.5 rounded-full border border-white/10 bg-neutral-900/60 p-0.5"
        >
          <SegmentedIndicator active={shown ?? 0} />
          {rounds.rounds.map((round) => (
            <button
              key={round.number}
              type="button"
              role="radio"
              aria-checked={shown === round.number}
              data-segment-active={shown === round.number}
              onClick={() => {
                onShow(round.number);
              }}
              className={`relative rounded-full px-3 py-1 font-display text-[11px] font-semibold tracking-wide uppercase transition-colors ${
                shown === round.number ? 'text-white' : 'text-neutral-400 hover:text-white'
              }`}
            >
              {labelOf(round)}
            </button>
          ))}
        </div>
      )}

      {canEdit && last && !last.final && (
        <Card className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h3 className="title-card">
              {next ? (next.final ? 'Grupo final' : next.name) : 'Siguiente ronda'}
            </h3>
            <p className="mt-1 text-sm text-neutral-400">
              {next
                ? `Pasan ${String(next.players)} jugadores (el 1.º y el 2.º de cada grupo de la ${last.name}): ${
                    next.final
                      ? 'juegan el grupo final, que define el podio.'
                      : `${String(next.groupCount)} grupos, en serpiente por puesto y ranking, sin repetir grupo.`
                  }`
                : `Se sortea cuando cada grupo de la ${last.name} tenga su 1.º y su 2.º definidos (${String(decided)} de ${String(last.count)} grupos).`}
            </p>
          </div>
          <Button
            disabled={!next || drawing}
            onClick={() => {
              setDrawing(true);
              void onDraw().finally(() => {
                setDrawing(false);
              });
            }}
          >
            {drawing ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Shuffle className="size-4" aria-hidden="true" />
            )}
            {next?.final ? 'Sortear grupo final' : `Sortear ${next?.name ?? 'siguiente ronda'}`}
          </Button>
          {error && (
            <p role="alert" className="w-full text-sm text-red-300">
              {error}
            </p>
          )}
        </Card>
      )}
      {canEdit && last?.final && error && (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}

export function GroupsPage() {
  const tournament = useOutletContext<Tournament>();
  const {
    view,
    canEdit,
    setGroupPlayers,
    addGroup,
    setTieOrder,
    drawNextGroupRound,
    deleteLastGroupRound,
    deleteGroupDraw,
  } = tournament;
  // A group added by hand: its editor is open.
  const [addingGroup, setAddingGroup] = useState(false);
  // «Grupos sucesivos»: the round shown (null: the last one drawn).
  const [roundChoice, setRoundChoice] = useState<number | null>(null);
  const { slug = '' } = useParams();
  const { seedIds, settings, groupStage } = view;
  const teams = isTeamCompetition(view.competition);
  // Who plays the groups: the players (Individual) or the teams (Equipos).
  const players: Participant[] = teams ? view.teams : view.players;
  const knockoutStarted = view.knockout?.hasResults ?? false;
  // The search lives in the URL (kept on reload and in a shared link).
  const [query, setQuery] = useUrlQuery();
  // "Volver a sortear" goes back to the draw setup to choose the group size again.
  const [redrawing, setRedrawing] = useState(false);
  // Asked first: a redraw replaces every group.
  const [confirmingRedraw, setConfirmingRedraw] = useState(false);
  // Deleting the draw is asked first too; a failed delete.
  const [confirmingDrawDelete, setConfirmingDrawDelete] = useState(false);
  const [drawDeleteError, setDrawDeleteError] = useState<string | null>(null);
  // «Grupos sucesivos»: deleting the last round is asked first; a failed draw or delete.
  const [confirmingRoundDelete, setConfirmingRoundDelete] = useState(false);
  const [roundError, setRoundError] = useState<string | null>(null);
  // The print window, and what comes chosen in it (null: closed).
  const [printing, setPrinting] = useState<GroupPrintStart | null>(null);
  // Right after a draw (not on opening the page), the groups fill up in the draw's order
  // (drawOrder), one participant at a time; "Saltar" shows them all at once. Under reduced
  // motion they just appear.
  const [revealing, setRevealing] = useState(false);
  const startReveal = () => {
    if (!prefersReducedMotion()) setRevealing(true);
  };
  const revealDelays = (() => {
    if (!revealing || !groupStage) return null;
    const order = drawOrder(
      groupStage.groups,
      (participant) => participantRanking(participant, teamSize(settings.teamSystem).positions),
      settings.seeded,
    );
    const step = revealStep(order.length);
    return new Map(order.map((slot, index) => [slot.id, Math.round(index * step)]));
  })();
  const revealMs = revealDelays ? revealDuration(revealDelays.size) : 0;
  // Once the last one is in place it's over, so a search or a filter doesn't replay it.
  useEffect(() => {
    if (!revealing) return;
    const timer = window.setTimeout(() => {
      setRevealing(false);
    }, revealMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [revealing, revealMs]);

  // Doubles and mixed doubles have no groups (the pairs go straight into the bracket): this
  // section is where their pairs are formed.
  if (isDirectKnockout(view.competition)) return <PairsPage tournament={tournament} />;
  // 1 or 2 teams have no groups either: the final is drawn directly in Llaves (a lone team is
  // the champion).
  if (view.direct) {
    return (
      <div className="page-stack">
        <SectionHeader title="Grupos" text="Fase de grupos del torneo." />
        <EmptyState
          icon={ListOrdered}
          title="Sin fase de grupos"
          text={
            view.knockout
              ? 'La final de esta competencia se sorteó sin grupos: se juega en Llaves.'
              : view.teams.length === 1
                ? 'Con un solo equipo no hay grupos: ese equipo es el campeón.'
                : 'Con 1 o 2 equipos no hay grupos: se juega la final directamente.'
          }
        >
          <ButtonLink to="../llaves" relative="path" variant="soft">
            Ir a las llaves
          </ButtonLink>
        </EmptyState>
      </div>
    );
  }

  if (!groupStage) {
    // Only the organizer draws; anyone else just sees that there are no groups yet.
    return canEdit ? (
      <DrawSetup
        tournament={tournament}
        initialSize={settings.defaultGroupSize}
        onDrawn={startReveal}
      />
    ) : (
      <div className="page-stack">
        <SectionHeader title="Grupos" text="Fase de grupos del torneo." />
        <EmptyState
          icon={ListOrdered}
          title="Aún no hay grupos"
          text="Los grupos aparecen aquí cuando el organizador haga el sorteo."
        />
      </div>
    );
  }

  const { groups, withoutGroup, hasResults, played, total: totalMatches } = groupStage;
  // Size most groups have now: preselected when redrawing.
  const currentSize = Math.min(
    settings.maxGroupSize,
    Math.max(settings.minGroupSize, Math.round(players.length / groups.length)),
  );

  if (redrawing) {
    return (
      <DrawSetup
        tournament={tournament}
        initialSize={currentSize}
        onDrawn={() => {
          setRedrawing(false);
          startReveal();
        }}
        onCancel={() => {
          setRedrawing(false);
        }}
      />
    );
  }

  // «Todos contra todos»: one group with everyone, its table the final ranking.
  const roundRobin = playsRoundRobin(settings.format, view.competition);
  // «Grupos sucesivos»: its rounds, and the one shown (the last one unless another is chosen).
  const rounds = view.groupRounds;
  const lastRound = rounds?.rounds.at(-1) ?? null;
  const shownRound =
    rounds?.rounds.find((round) => round.number === roundChoice) ?? lastRound ?? null;
  const roundOfGroup = (groupIndex: number) =>
    rounds?.rounds.find(
      (round) => groupIndex >= round.first && groupIndex < round.first + round.count,
    ) ?? null;
  // Who goes on from a group: nobody in «Todos contra todos» nor from the final group; the 1st
  // and 2nd in the other rounds; else the tournament's setting.
  const qualifiersOf = (round: GroupRoundsView['rounds'][number] | null) => {
    if (roundRobin || round?.final) return 0;
    return round ? 2 : settings.qualifiersPerGroup;
  };
  // Where the 1st and 2nd of a round go: the final group with 4 or fewer of them.
  const nextLabelOf = (round: GroupRoundsView['rounds'][number]) =>
    round.count * 2 <= 4 ? 'el grupo final' : `la ${String(round.number + 1)}.ª ronda`;
  // Every group (the search narrows them down): with rounds, those of the round shown, or of
  // every round while searching.
  const visibleGroups = groups
    .map((group, groupIndex) => ({ group, groupIndex }))
    .filter(
      ({ groupIndex }) =>
        !shownRound ||
        query.trim() !== '' ||
        (groupIndex >= shownRound.first && groupIndex < shownRound.first + shownRound.count),
    )
    .filter(({ group }) => groupMatchesQuery(group, query));
  const shownGroups = shownRound
    ? groups.slice(shownRound.first, shownRound.first + shownRound.count)
    : groups;
  // Only highlight names for a player search, not for a group number search.
  const playerQuery = groupNumberFromQuery(query) === null ? query : '';
  // A group is added by hand until the bracket is drawn (it counts the groups) and, with rounds,
  // only in the 1st one (the next ones are made of those who go on).
  const canAddGroup =
    canEdit &&
    !roundRobin &&
    !knockoutStarted &&
    view.knockout === null &&
    (rounds?.rounds.length ?? 1) === 1;

  return (
    <div className="page-stack">
      <SectionHeader
        title="Grupos"
        text={
          shownRound
            ? shownRound.final
              ? `Grupos sucesivos · Grupo final de ${String(shownGroups[0]?.players.length ?? 0)}: define el podio (el 3.º y el 4.º comparten el bronce).`
              : `Grupos sucesivos · ${shownRound.name}: ${describeSizes(shownGroups.map((group) => group.players.length))} · el 1.º y el 2.º de cada grupo pasan a ${nextLabelOf(shownRound)}.`
            : roundRobin
              ? `Todos contra todos · ${String(groups[0]?.players.length ?? 0)} jugadores, ${String(totalMatches)} partidos · la tabla del grupo da el puesto de cada uno.`
              : groups.length === 1
                ? `Grupo único de ${String(groups[0]?.players.length ?? 0)} · no hay llaves: la tabla del grupo es el resultado final.`
                : `${describeSizes(groups.map((group) => group.players.length))} · ${settings.qualifiersPerGroup === 1 ? 'clasifica el 1.º' : 'clasifican los 2 primeros'} de cada grupo a la fase eliminatoria.`
        }
      >
        <PlayedCounter played={played} total={totalMatches} />
      </SectionHeader>

      {/* As in Partidos and Llaves: the actions (icon and label) and the
          search on the right. */}
      <PageToolbar
        actions={
          <>
            {revealing && (
              <button
                type="button"
                onClick={() => {
                  setRevealing(false);
                }}
                title="Mostrar todos los grupos ya"
                className={toolButtonClass}
              >
                <SkipForward className="size-4" aria-hidden="true" />
                Saltar
              </button>
            )}
            {canEdit && rounds?.canDeleteLast && lastRound && (
              <button
                type="button"
                onClick={() => {
                  setConfirmingRoundDelete(true);
                }}
                title={`Borrar ${lastRound.final ? 'el grupo final' : `la ${lastRound.name}`} (aún no tiene resultados)`}
                className={toolButtonClass}
              >
                <Trash2 className="size-4" aria-hidden="true" />
                {lastRound.final ? 'Borrar grupo final' : `Borrar ${lastRound.name}`}
              </button>
            )}
            {canAddGroup && !addingGroup && (
              <button
                type="button"
                onClick={() => {
                  setAddingGroup(true);
                }}
                title={`Agregar un grupo a mano con ${teams ? 'equipos' : 'jugadores'} de otros grupos o sin grupo`}
                className={toolButtonClass}
              >
                <Plus className="size-4" aria-hidden="true" />
                Nuevo grupo
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  setConfirmingRedraw(true);
                }}
                disabled={hasResults}
                title={hasResults ? 'Ya hay resultados cargados' : 'Volver a sortear'}
                className={toolButtonClass}
              >
                <Shuffle className="size-4" aria-hidden="true" />
                Volver a sortear
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  setDrawDeleteError(null);
                  setConfirmingDrawDelete(true);
                }}
                disabled={hasResults}
                title={
                  hasResults
                    ? 'Ya hay resultados cargados'
                    : 'Borrar el sorteo: los grupos quedan sin sortear'
                }
                className={toolButtonClass}
              >
                <Trash2 className="size-4" aria-hidden="true" />
                Borrar sorteo
              </button>
            )}
            <SplitButton
              icon={Printer}
              label="Imprimir planilla"
              menuLabel="Más opciones de impresión"
              onClick={() => {
                setPrinting({});
              }}
              options={groupPrintOptions({
                teams: isTeamCompetition(view.competition),
                matches: false,
                open: setPrinting,
                printAllGroups: () => {
                  printInPage(printUrl(slug, view.category, 'grupo/todos'));
                },
                printEveryCompetition: () => {
                  printInPage(printUrl(slug, view.category, 'grupos/todas'));
                },
              })}
            />
            <Link
              to="../partidos"
              relative="path"
              title="Partidos del grupo"
              className={toolButtonClass}
            >
              <CalendarDays className="size-4" aria-hidden="true" />
              Ir a partidos
            </Link>
          </>
        }
        search={<GroupFilterBar query={query} onQueryChange={setQuery} />}
      />

      {printing && (
        <PrintGroupsModal
          start={printing}
          competition={view.category}
          groups={groups}
          wholeGroupsOnly
          teams={isTeamCompetition(view.competition)}
          onClose={() => {
            setPrinting(null);
          }}
        />
      )}

      {/* As in Llaves: a redraw replaces the groups, so it's asked first. */}
      <Modal
        open={confirmingRedraw}
        onClose={() => {
          setConfirmingRedraw(false);
        }}
        title={roundRobin ? '¿Volver a sortear el grupo?' : '¿Volver a sortear los grupos?'}
        description={
          roundRobin
            ? 'Se arma un sorteo nuevo del grupo: se pierde el orden actual, incluidos los cambios hechos a mano.'
            : 'Se vuelve a elegir el tamaño de los grupos y se arma un sorteo nuevo: se pierden los grupos actuales, incluidos los cambios hechos a mano.'
        }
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
              setRedrawing(true);
            }}
          >
            <Shuffle className="size-4" aria-hidden="true" />
            Volver a sortear
          </Button>
        </div>
      </Modal>

      {/* Deleting the draw goes back to before it (as Llaves's «Borrar sorteo de llaves»). */}
      <Modal
        open={confirmingDrawDelete}
        onClose={() => {
          setConfirmingDrawDelete(false);
        }}
        title="¿Borrar el sorteo de grupos?"
        description={`${
          rounds
            ? 'Se borran todas las rondas: '
            : roundRobin
              ? 'El grupo queda sin sortear: '
              : 'Los grupos quedan sin sortear: '
        }se pierden sus partidos, horarios y tarjetas, y los cambios hechos a mano.${
          view.knockout ? ' También se borra el sorteo de las llaves.' : ''
        } Los inscritos no cambian.`}
      >
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="outlined"
            onClick={() => {
              setConfirmingDrawDelete(false);
            }}
          >
            Cancelar
          </Button>
          <Button
            onClick={() => {
              setConfirmingDrawDelete(false);
              setRoundChoice(null);
              deleteGroupDraw().catch((failure: unknown) => {
                setDrawDeleteError(
                  failure instanceof ApiError ? failure.message : 'Error inesperado.',
                );
              });
            }}
          >
            <Trash2 className="size-4" aria-hidden="true" />
            Borrar sorteo
          </Button>
        </div>
      </Modal>
      {drawDeleteError && (
        <p role="alert" className="text-sm text-red-300">
          {drawDeleteError}
        </p>
      )}

      {rounds && lastRound && (
        <Modal
          open={confirmingRoundDelete}
          onClose={() => {
            setConfirmingRoundDelete(false);
          }}
          title={lastRound.final ? '¿Borrar el grupo final?' : `¿Borrar la ${lastRound.name}?`}
          description="Se quitan sus grupos (con sus horarios y tarjetas) y vuelve a quedar lista para sortear. La ronda anterior no cambia."
        >
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="outlined"
              onClick={() => {
                setConfirmingRoundDelete(false);
              }}
            >
              Cancelar
            </Button>
            <Button
              onClick={() => {
                setConfirmingRoundDelete(false);
                setRoundChoice(null);
                deleteLastGroupRound().catch((failure: unknown) => {
                  setRoundError(
                    failure instanceof ApiError ? failure.message : 'Error inesperado.',
                  );
                });
              }}
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Borrar
            </Button>
          </div>
        </Modal>
      )}

      {rounds && (
        <RoundsBar
          rounds={rounds}
          shown={shownRound?.number ?? null}
          onShow={setRoundChoice}
          canEdit={canEdit}
          groups={groups}
          error={roundError}
          onDraw={() => {
            setRoundError(null);
            return drawNextGroupRound().then(
              () => {
                setRoundChoice(null);
              },
              (failure: unknown) => {
                setRoundError(failure instanceof ApiError ? failure.message : 'Error inesperado.');
              },
            );
          }}
        />
      )}

      {canAddGroup && addingGroup && (
        <section
          aria-labelledby="new-group"
          className="overflow-hidden rounded-3xl border border-primary-500/40 bg-neutral-900/45"
        >
          <header className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
            <h3 id="new-group" className="title-sub">
              Grupo {groups.length + 1}
            </h3>
            <Badge tone="primary">Nuevo</Badge>
          </header>
          <div className="border-t border-white/10">
            <GroupEditor
              groupIndex={groups.length}
              groups={groups}
              players={players}
              teams={teams}
              minSize={settings.minGroupSize}
              maxSize={settings.maxGroupSize}
              onSave={async (playerIds) => {
                await addGroup(playerIds);
                setAddingGroup(false);
              }}
              onCancel={() => {
                setAddingGroup(false);
              }}
            />
          </div>
        </section>
      )}

      {visibleGroups.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-white/15 px-5 py-8 text-center text-sm text-neutral-400">
          Ningún {teams ? 'equipo' : 'jugador'} ni grupo coincide con «{query}».
        </p>
      ) : (
        // As many groups a row as fit whole: each table needs about 32rem (groups of 5-6, with
        // more columns, about 42rem), so two fit side by side on most laptops.
        <div className="@container">
          <div
            className={`grid items-start gap-4 ${
              Math.max(...groups.map((group) => group.players.length)) <= 4
                ? 'grid-cols-[repeat(auto-fill,minmax(min(100%,32rem),1fr))]'
                : 'grid-cols-[repeat(auto-fill,minmax(min(100%,42rem),1fr))]'
            }`}
          >
            {visibleGroups.map(({ group, groupIndex }) => {
              const round = roundOfGroup(groupIndex);
              // With rounds, a group is edited within its round: after the 1st, only with the
              // players who went on to it.
              const roundGroups = round
                ? groups.slice(round.first, round.first + round.count)
                : groups;
              const roundPlayers =
                round && round.number > 1 ? roundGroups.flatMap((entry) => entry.players) : players;
              // An earlier round is closed: it decided who plays the later ones.
              const editable = canEdit && (!round || round.number === lastRound?.number);
              return (
                <GroupMatrix
                  key={group.name}
                  group={group}
                  groupIndex={round ? groupIndex - round.first : groupIndex}
                  groups={roundGroups}
                  players={roundPlayers}
                  teams={teams}
                  seedIds={round && round.number > 1 ? [] : seedIds}
                  finalGroup={round?.final ?? false}
                  roundRobin={roundRobin}
                  nextLabel={round && !round.final ? nextLabelOf(round) : undefined}
                  qualifiersPerGroup={qualifiersOf(round)}
                  scoring={settings.scoring}
                  minSize={settings.minGroupSize}
                  // Everyone against everyone: one group of up to 20.
                  maxSize={roundRobin ? ROUND_ROBIN_MAX_PLAYERS : settings.maxGroupSize}
                  query={playerQuery}
                  canEdit={editable}
                  seenKey={`${view.id}|${view.category}|grupo ${group.name}`}
                  revealDelays={revealDelays}
                  onSavePlayers={(playerIds) => setGroupPlayers(groupIndex, playerIds)}
                  onSetTieOrder={
                    // Once the bracket has results, the group positions can't change (and only
                    // the organizer defines them).
                    knockoutStarted || !editable
                      ? undefined
                      : (playerIds) => setTieOrder(groupIndex, playerIds)
                  }
                />
              );
            })}
          </div>
        </div>
      )}

      {canEdit && withoutGroup.length > 0 && (
        <section
          aria-labelledby="without-group"
          className="rounded-3xl border border-tertiary-500/40 bg-tertiary-500/10 px-5 py-4"
        >
          <h3 id="without-group" className="title-card text-tertiary-200">
            Sin grupo ({withoutGroup.length})
          </h3>
          <p className="mt-1 text-sm text-neutral-400">
            {teams
              ? 'Armados después del sorteo o quitados de un grupo a mano. Para ubicarlos, edita un grupo y elígelos en una posición'
              : 'Inscritos después del sorteo o quitados de un grupo a mano. Para ubicarlos, edita un grupo y escribe su Nr. en una posición'}
            {hasResults ? '.' : ', o vuelve a sortear para repartir a todos.'}
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {withoutGroup.map((player) => (
              <li
                key={player.id}
                className="flex items-center gap-2 rounded-lg bg-neutral-900 px-3 py-1.5 text-sm"
              >
                {!isTeam(player) && <PlayerBib value={participantBib(player)} />}
                <span className="text-neutral-100">{participantName(player)}</span>
                <span className="text-xs text-neutral-500">{participantDelegation(player)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-neutral-400">
        <span className="flex items-center gap-2">
          <GroupPosition value={1} />
          Posición en el grupo (orden de partidos)
        </span>
        <span className="flex items-center gap-2">
          <PlayerBib value={7} />
          Número del jugador (Nr.)
        </span>
        <span className="flex items-center gap-2">
          <span className="h-4 w-1 rounded-full bg-secondary-500" aria-hidden="true" />
          {rounds ? 'Pasa a la siguiente ronda' : 'Clasifica a la fase eliminatoria'}
        </span>
        <span className="flex items-start gap-2">
          <Info className="mt-0.5 size-4 shrink-0 text-primary-300" aria-hidden="true" />
          Celda = resultado del jugador de la fila contra el de la columna. Debajo, los sets: el
          número es el puntaje del rival en sets ganados; negativo, el propio en sets perdidos.
        </span>
      </div>
    </div>
  );
}
