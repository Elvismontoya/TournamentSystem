import {
  ArrowLeftRight,
  ArrowUpDown,
  Ban,
  Flag,
  Minus,
  Plus,
  SkipForward,
  Timer,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { LiveMatchView, LivePlayer, Side } from '../../api/broadcast.ts';
import { MATCH_CARDS, type MatchCard } from '../../api/types.ts';
import { Button } from '../../components/ui/Button.tsx';
import type { ScoreboardActions } from './LiveScoreboard.tsx';
import { Confirm, NameField, SetEditor } from './ScoreboardParts.tsx';
import {
  CARD_LABEL,
  CARD_TONE,
  ENDS_CHANGE_AT,
  SIDES,
  cardBlocked,
  endsChanged,
  other,
  pointCall,
  removeCardQuestion,
  setsToWin,
  sideName,
} from './scoreboardRules.ts';
import { clock, useSetBreak } from './useSetBreak.ts';

/** A time-out lasts one minute. */
const TIMEOUT_SECONDS = 60;

type Court = 'top' | 'bottom';

/**
 * Whether a side plays on the left half as the umpire sees the table: side A, unless the ends
 * were changed («Cambiar lados», or by themselves at 5 in the deciding set).
 */
function onLeft(side: Side, flipped: boolean): boolean {
  return (side === 0) !== flipped;
}

/**
 * A side's right-hand court as the umpire sees the table (net down the middle): the side on the
 * left half faces right, so its right hand is the bottom court; the one on the right, facing
 * left, the top one. The serve goes from the server's right-hand court to the receiver's: a
 * diagonal.
 */
function rightHand(side: Side, flipped: boolean): Court {
  return onLeft(side, flipped) ? 'bottom' : 'top';
}

/**
 * Who stands in each court of the table: in each side's right-hand court, the player who serves
 * or receives the next point (`active`, the first player if unknown); the partner (doubles) in
 * the other one.
 */
function courtsOf(
  match: LiveMatchView,
  active: [Side, Side],
  flipped: boolean,
): Record<Court, [Side | null, Side | null]> {
  const courts: Record<Court, [Side | null, Side | null]> = {
    top: [null, null],
    bottom: [null, null],
  };
  for (const side of SIDES) {
    const near = rightHand(side, flipped);
    courts[near][side] = active[side];
    if (match.rules.doubles) courts[near === 'top' ? 'bottom' : 'top'][side] = other(active[side]);
  }
  return courts;
}

/** The match whose ends the referee changed, kept for a reload of the page. */
const FLIP_KEY = 'referee-flipped';

function readFlipped(): string | null {
  try {
    return sessionStorage.getItem(FLIP_KEY);
  } catch {
    return null;
  }
}

function saveFlipped(id: string | null) {
  try {
    if (id === null) sessionStorage.removeItem(FLIP_KEY);
    else sessionStorage.setItem(FLIP_KEY, id);
  } catch {
    // Storage blocked: the change lasts while the page is open.
  }
}

/** The last time-out called, while its minute runs: whose, and the seconds left. */
function useTimeoutLeft(match: LiveMatchView): { side: Side; left: number } | null {
  let last: { side: Side; end: number } | null = null;
  for (const side of SIDES) {
    const at = match.timeouts[side];
    const end = at ? Date.parse(at) + TIMEOUT_SECONDS * 1000 : Number.NaN;
    if (!Number.isNaN(end) && (last === null || end > last.end)) last = { side, end };
  }
  const end = last?.end ?? 0;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (end === 0) return;
    const id = setInterval(() => {
      const at = Date.now();
      setNow(at);
      if (at >= end) clearInterval(id);
    }, 250);
    return () => {
      clearInterval(id);
    };
  }, [end]);
  if (last === null || now >= end) return null;
  return { side: last.side, left: Math.min(TIMEOUT_SECONDS, Math.ceil((end - now) / 1000)) };
}

/**
 * The referee's touchpad (the tablet or phone at the table), after the umpires' ones: the sets
 * on top; the table drawn with who serves (S) and who receives (R); big + under each side, −
 * next to it, the cards above; and the set's score between them. Until the first point, who
 * serves is picked by touching the player on the table (in doubles, then who receives; and
 * before each later set's first point, who of the pair due to serve serves first); then the
 * server turns it as the rules say (every two points, every point from 10-10; in doubles
 * the receiving order changes at 5 in the deciding set). In the deciding set the players change
 * ends when one reaches 5: the table turns by itself, with a notice. The broadcast's panel keeps
 * its own scoreboard.
 */
export function RefereeTouchpad({
  match,
  actions,
  next,
}: {
  match: LiveMatchView;
  actions: ScoreboardActions;
  /** The next match of the table's queue, once this one is over (null: none programmed). */
  next: { label: string; load: () => void } | null;
}) {
  const { state } = match;
  const [cardsOf, setCardsOf] = useState<Side | null>(null);
  const [askWalkover, setAskWalkover] = useState(false);
  // Doubles: the server touched on the table, waiting for the receiver.
  const [picked, setPicked] = useState<LivePlayer | null>(null);
  // The closed set being corrected (of this match: another one loaded leaves it).
  const [fixing, setFixing] = useState<{ match: string; set: number } | null>(null);
  const editing = fixing?.match === match.id && fixing.set < state.sets.length ? fixing.set : null;

  const playing = state.started && !state.finished;
  // Who serves can be picked (or picked again) until the first point.
  const canPick =
    !state.finished &&
    state.setOver === null &&
    state.sets.length === 0 &&
    state.points[0] === 0 &&
    state.points[1] === 0;
  // Once the match ended, the score shows its last set: − on it plays that set again.
  const ended = state.finished && !state.walkover;
  const shown = ended ? (state.sets.at(-1) ?? state.points) : state.points;
  const deciding = state.setOver !== null && state.setsWon[state.setOver] + 1 >= setsToWin(match);
  const timeout = useTimeoutLeft(match);
  // A won set: «Siguiente set», or by itself after the break.
  const breakLeft = useSetBreak(match, actions.autoNextSet);

  // Who is in front on each side: who serves and receives now (the server touched, while the
  // receiver is picked).
  const active = [0, 1].map((value) => {
    const side: Side = value === 0 ? 0 : 1;
    if (picked?.side === side) return picked.player;
    if (state.server?.side === side) return state.server.player;
    if (state.receiver?.side === side) return state.receiver.player;
    return 0;
  }) as [Side, Side];
  const serving: Side | null = picked ? picked.side : (state.server?.side ?? null);

  const pick = (side: Side, player: Side) => {
    if (!match.rules.doubles) {
      actions.serve({ side, server: 0, receiver: 0 });
      return;
    }
    if (picked?.side === side && picked.player === player) {
      setPicked(null);
      return;
    }
    if (!picked || picked.side === side) {
      setPicked({ side, player });
      return;
    }
    actions.serve({ side: picked.side, server: picked.player, receiver: player });
    setPicked(null);
  };

  // Doubles, a later set before its first point: the pair due to serve chooses who of the two
  // serves first (the receiver follows from the set before).
  const choosing = state.serverChoice && state.server !== null;
  let onPick: ((side: Side, player: Side) => void) | null = null;
  if (canPick) onPick = pick;
  else if (choosing) {
    onPick = (side, player) => {
      if (side === state.server?.side) actions.server(player);
    };
  }

  // «Cambiar lados»: the ends as the umpire sees them, changed by hand each set (only the view).
  // In the deciding set they change again by themselves when a side reaches 5 (and back if a −
  // takes it under 5).
  const [flippedFor, setFlippedFor] = useState(readFlipped);
  const flippedByHand = flippedFor === match.id;
  const changedEnds = endsChanged(match);
  const flipped = flippedByHand !== changedEnds;
  const order: [Side, Side] = flipped ? [1, 0] : [0, 1];
  const flip = () => {
    const id = flippedByHand ? null : match.id;
    setFlippedFor(id);
    saveFlipped(id);
  };
  // The notice, from the point that changed them until someone passes 5.
  const changeNotice =
    changedEnds &&
    playing &&
    state.setOver === null &&
    Math.max(...state.points) === ENDS_CHANGE_AT;

  // Doubles, «Rotar jugadores»: which of the pair stands in front (serves or receives), before
  // the set's first point. In the first set, either pair once who serves and receives is known;
  // in a later set, only the pair due to serve (the receiver follows from the set before).
  const canRotate = (side: Side): boolean => {
    if (!match.rules.doubles) return false;
    if (canPick) {
      if (picked) return picked.side === side;
      return state.server !== null && state.receiver !== null;
    }
    return choosing && state.server?.side === side;
  };
  const rotate = (side: Side) => {
    if (picked) {
      setPicked({ side, player: other(picked.player) });
      return;
    }
    const { server, receiver } = state;
    if (!server) return;
    if (canPick && receiver) {
      actions.serve(
        server.side === side
          ? { side, server: other(server.player), receiver: receiver.player }
          : { side: server.side, server: server.player, receiver: other(receiver.player) },
      );
    } else if (choosing && server.side === side) actions.server(other(server.player));
  };

  const rename = (side: Side, player: number, name: string) => {
    const players: [string[], string[]] = [[...match.players[0]], [...match.players[1]]];
    players[side][player] = name;
    actions.rename({ players, delegations: match.delegations });
  };

  return (
    <div className="flex flex-col gap-4">
      <MatchHeading match={match} />
      <GamesTable
        match={match}
        points={shown}
        editing={editing}
        onRename={rename}
        onEditSet={
          state.walkover
            ? null
            : (set) => {
                setFixing(editing === set ? null : { match: match.id, set });
              }
        }
      />
      {editing !== null && (
        <SetEditor
          key={`${match.id}-${String(editing)}`}
          match={match}
          set={editing}
          onSave={(points) => {
            actions.editSet(editing, points);
            setFixing(null);
          }}
          onCancel={() => {
            setFixing(null);
          }}
        />
      )}

      <div className="grid grid-cols-2 gap-x-3 gap-y-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)_minmax(0,1fr)] md:gap-x-5">
        <div className="col-span-2 flex flex-col gap-3 md:col-span-1 md:col-start-2 md:row-start-1">
          {(canPick || choosing) && <ServeHint match={match} picked={picked} />}
          {changeNotice && (
            <p
              role="status"
              className="flex animate-unfold items-center gap-2 rounded-2xl border border-tertiary-400/60 bg-tertiary-500/15 px-3 py-2 text-sm text-neutral-100"
            >
              <ArrowLeftRight className="size-4 shrink-0 text-tertiary-300" aria-hidden="true" />
              <span>
                <strong className="font-semibold">Cambio de lado.</strong> Set decisivo: llegaron a{' '}
                {ENDS_CHANGE_AT} puntos y los jugadores cambian de lado. La mesa ya está girada.
              </span>
            </p>
          )}
          <TableView
            match={match}
            active={active}
            serving={serving}
            timeout={timeout}
            picked={picked}
            onPick={onPick}
            pickSide={!canPick && choosing ? (state.server?.side ?? null) : null}
            flipped={flipped}
          />
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            {match.rules.doubles ? (
              <RotateButton
                match={match}
                side={order[0]}
                enabled={canRotate(order[0])}
                onRotate={rotate}
                className="justify-self-start"
              />
            ) : (
              <span />
            )}
            <Button
              variant="soft"
              onClick={flip}
              aria-pressed={flipped}
              title="Pone a cada lado de la mesa quien juega ahí en este set"
              className="min-h-11"
            >
              <ArrowLeftRight className="size-4" aria-hidden="true" />
              Cambiar lados
            </Button>
            {match.rules.doubles && (
              <RotateButton
                match={match}
                side={order[1]}
                enabled={canRotate(order[1])}
                onRotate={rotate}
                className="justify-self-end"
              />
            )}
          </div>
        </div>

        <div className="col-span-2 flex flex-col gap-3 md:col-span-1 md:col-start-2 md:row-start-2">
          <ScorePanel match={match} points={shown} order={order} />
          {playing && state.setOver !== null && (
            <div className="flex animate-unfold flex-col gap-3 rounded-2xl border border-secondary-400/40 bg-secondary-500/10 p-3 sm:flex-row sm:items-center">
              <p className="flex-1 text-sm text-neutral-100">
                {deciding ? 'Partido' : `Set ${String(state.sets.length + 1)}`} para{' '}
                <strong className="font-semibold">{sideName(match, state.setOver)}</strong>{' '}
                <span className="tabular-nums">
                  {state.points[state.setOver]}–{state.points[other(state.setOver)]}
                </span>
                .
                {breakLeft !== null && (
                  <span className="block text-neutral-400">
                    {deciding ? 'El partido se cierra solo en' : 'El siguiente set empieza solo en'}{' '}
                    <span role="timer" className="font-semibold text-tertiary-300 tabular-nums">
                      {clock(breakLeft)}
                    </span>
                    .
                  </span>
                )}
              </p>
              <Button onClick={actions.nextSet} className="min-h-12">
                {deciding ? (
                  <Flag className="size-4" aria-hidden="true" />
                ) : (
                  <SkipForward className="size-4" aria-hidden="true" />
                )}
                {deciding ? 'Terminar partido' : 'Siguiente set'}
              </Button>
            </div>
          )}
          {state.finished && state.winner !== null && (
            <div className="flex animate-unfold flex-col gap-3 rounded-2xl border border-secondary-400/40 bg-secondary-500/10 p-3 sm:flex-row sm:items-center">
              <Trophy
                className="hidden size-6 shrink-0 text-secondary-300 sm:block"
                aria-hidden="true"
              />
              <p className="flex-1 text-sm text-neutral-100">
                Ganó <strong className="font-semibold">{sideName(match, state.winner)}</strong>{' '}
                {state.walkover
                  ? 'por W.O.'
                  : `${String(state.setsWon[state.winner])}–${String(state.setsWon[other(state.winner)])}`}
                .{' '}
                <span className="text-neutral-400">
                  {next ? `Sigue: ${next.label}.` : 'No hay más partidos programados en esta mesa.'}
                </span>
              </p>
              {next && (
                <Button onClick={next.load} className="min-h-12">
                  <SkipForward className="size-4" aria-hidden="true" />
                  Siguiente partido
                </Button>
              )}
            </div>
          )}
        </div>

        {order.map((side) => (
          <SideControls
            key={side}
            match={match}
            side={side}
            left={onLeft(side, flipped)}
            canPoint={playing && state.setOver === null}
            canMinus={(playing || ended) && shown[side] > 0}
            cardsOpen={cardsOf === side}
            onToggleCards={() => {
              setCardsOf(cardsOf === side ? null : side);
            }}
            onPoint={() => {
              actions.point(side);
            }}
            onMinus={() => {
              const points: [number, number] = [...shown];
              points[side] -= 1;
              actions.adjust(points);
            }}
            onCard={(card) => {
              actions.card(side, card);
              setCardsOf(null);
            }}
            onRemoveCard={(card) => {
              actions.removeCard(side, card);
            }}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
        <Button
          variant="ghost"
          disabled={state.finished}
          onClick={() => {
            setAskWalkover(!askWalkover);
          }}
        >
          <Ban className="size-4" aria-hidden="true" />
          {state.started ? 'W.O.' : 'No se juega (W.O.)'}
        </Button>
      </div>
      {askWalkover && !state.finished && (
        <Confirm
          text="¿Quién gana por W.O.?"
          onCancel={() => {
            setAskWalkover(false);
          }}
        >
          {SIDES.map((side) => (
            <Button
              key={side}
              variant="soft"
              onClick={() => {
                actions.walkover(side);
                setAskWalkover(false);
              }}
            >
              {sideName(match, side)}
            </Button>
          ))}
        </Confirm>
      )}
    </div>
  );
}

/** What is played: competition and phase, the rules, the encounter's global, and the call. */
function MatchHeading({ match }: { match: LiveMatchView }) {
  const call = pointCall(match);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-neutral-200">
          {[match.competition, match.phase].filter(Boolean).join(' · ') || 'Partido'}
        </p>
        <p className="text-xs text-neutral-500">
          Al mejor de {match.rules.bestOf} · a {match.rules.gamePoints}
          {match.reference === null && ' · escrito a mano, no se guarda en el torneo'}
        </p>
      </div>
      {match.teams && match.encounterScore && (
        <p className="flex items-center gap-2 rounded-lg border border-white/10 px-2.5 py-1 text-xs text-neutral-200">
          <span className="max-w-32 truncate">{match.teams[0]}</span>
          <span className="font-poster text-lg leading-none text-secondary-300 tabular-nums">
            {match.encounterScore[0]}–{match.encounterScore[1]}
          </span>
          <span className="max-w-32 truncate">{match.teams[1]}</span>
        </p>
      )}
      {call && (
        <p
          aria-live="polite"
          className="rounded-lg bg-tertiary-400 px-2.5 py-1 font-display text-xs font-semibold text-neutral-950"
        >
          {call}
        </p>
      )}
    </div>
  );
}

/**
 * The sets, one column each: the closed ones (touched, corrected), the one played (highlighted)
 * and the rest.
 */
function GamesTable({
  match,
  points,
  editing,
  onRename,
  onEditSet,
}: {
  match: LiveMatchView;
  points: [number, number];
  /** The closed set being corrected (0 the first), or null. */
  editing: number | null;
  onRename: (side: Side, player: number, name: string) => void;
  /** A closed set touched (null: none can be corrected, a W.O.). */
  onEditSet: ((set: number) => void) | null;
}) {
  const { state, rules } = match;
  const games = Array.from({ length: rules.bestOf }, (_, index) => index);
  const playedAt = state.finished ? -1 : state.sets.length;

  return (
    <div className="overflow-x-auto rounded-2xl ring-1 ring-white/10">
      <table className="w-full border-collapse text-sm">
        <thead className="bg-primary-600/70 text-white">
          <tr>
            <th scope="col" className="px-3 py-2 text-left font-display text-xs font-semibold">
              Jugadores
            </th>
            {games.map((game) => (
              <th
                key={game}
                scope="col"
                className="w-11 px-1 py-2 text-center font-display text-xs font-semibold sm:w-14"
              >
                S{game + 1}
              </th>
            ))}
            <th
              scope="col"
              className="w-12 px-2 py-2 text-center font-display text-xs font-semibold"
            >
              Sets
            </th>
          </tr>
        </thead>
        <tbody>
          {SIDES.map((side) => (
            <tr key={side} className="border-t border-white/10 bg-neutral-900/70">
              <th scope="row" className="min-w-40 px-3 py-1.5 text-left font-normal sm:min-w-56">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={`size-2.5 shrink-0 rounded-full ${
                      state.server?.side === side
                        ? 'bg-tertiary-400 shadow-[0_0_8px] shadow-tertiary-400'
                        : 'bg-transparent'
                    }`}
                  />
                  <div className="flex min-w-0 flex-1 flex-col">
                    {match.players[side].map((player, index) => (
                      <NameField
                        key={player}
                        name={player}
                        serving={state.server?.side === side && state.server.player === index}
                        className="w-full text-sm sm:text-base"
                        onRename={(value) => {
                          onRename(side, index, value);
                        }}
                      />
                    ))}
                  </div>
                </div>
              </th>
              {games.map((game) => {
                const set = state.sets.at(game);
                if (game === playedAt) {
                  return (
                    <td
                      key={game}
                      className="bg-tertiary-400 px-1 text-center font-display text-base font-bold text-neutral-950 tabular-nums"
                    >
                      {points[side]}
                    </td>
                  );
                }
                const tone =
                  set && set[side] > set[other(side)]
                    ? 'font-semibold text-white'
                    : 'text-neutral-400';
                if (set && onEditSet) {
                  // Both rows open it: the second one only by touch (one stop for the keyboard).
                  return (
                    <td
                      key={game}
                      className={`p-0.5 text-center tabular-nums ${
                        editing === game ? 'bg-primary-500/35' : ''
                      }`}
                    >
                      <button
                        type="button"
                        tabIndex={side === 0 ? 0 : -1}
                        aria-hidden={side === 0 ? undefined : true}
                        aria-label={`Corregir el set ${String(game + 1)}: ${String(set[0])}–${String(set[1])}`}
                        aria-expanded={side === 0 ? editing === game : undefined}
                        title="Toca para corregir este set"
                        onClick={() => {
                          onEditSet(game);
                        }}
                        className={`w-full rounded-md px-1 py-1.5 underline decoration-white/25 decoration-dotted underline-offset-4 transition-colors hover:bg-white/10 ${tone}`}
                      >
                        {set[side]}
                      </button>
                    </td>
                  );
                }
                return (
                  <td key={game} className={`px-1 text-center tabular-nums ${tone}`}>
                    {set ? set[side] : ''}
                  </td>
                );
              })}
              <td className="px-2 text-center font-poster text-xl text-white tabular-nums">
                {state.setsWon[side]}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Until the first point: what to touch on the table to pick who serves (and receives). In
 * doubles, also before the first point of each later set: who of the pair serves first.
 */
function ServeHint({ match, picked }: { match: LiveMatchView; picked: LivePlayer | null }) {
  const { state } = match;
  if (state.sets.length > 0 && state.server) {
    return (
      <p
        aria-live="polite"
        className="rounded-2xl border border-tertiary-400/40 bg-tertiary-500/10 px-3 py-2 text-sm text-neutral-100"
      >
        Set {state.sets.length + 1}: la pareja de {sideName(match, state.server.side)} elige quién
        saca primero. Toca en la mesa a quien saca; recibe quien le sacó en el set anterior. Se
        puede cambiar hasta el primer punto.
      </p>
    );
  }
  let text = state.started
    ? 'Si no saca quien es, toca en la mesa a quien saca: se puede cambiar hasta el primer punto.'
    : 'Toca en la mesa al jugador que saca primero, según el sorteo.';
  if (match.rules.doubles) {
    if (picked) {
      text = `Saca ${match.players[picked.side][picked.player] ?? ''}. Ahora toca a quien recibe, de la otra pareja.`;
    } else if (!state.started) {
      text = 'Toca en la mesa al jugador que saca primero y luego al que recibe, según el sorteo.';
    }
  }
  return (
    <p
      aria-live="polite"
      className={`rounded-2xl px-3 py-2 text-sm ${
        state.started
          ? 'text-neutral-400'
          : 'border border-tertiary-400/40 bg-tertiary-500/10 text-neutral-100'
      }`}
    >
      {text}
    </p>
  );
}

/**
 * Doubles: swaps which of the pair stands in front (serves or receives), allowed before the
 * set's first point (see `canRotate`).
 */
function RotateButton({
  match,
  side,
  enabled,
  onRotate,
  className,
}: {
  match: LiveMatchView;
  side: Side;
  enabled: boolean;
  onRotate: (side: Side) => void;
  className: string;
}) {
  return (
    <Button
      variant="ghost"
      disabled={!enabled}
      onClick={() => {
        onRotate(side);
      }}
      aria-label={`Rotar los jugadores de ${sideName(match, side)}`}
      title={
        enabled
          ? `Cambia de puesto a los jugadores de ${sideName(match, side)}`
          : 'Se puede antes del primer punto del set, sabiendo quién saca'
      }
      className={`min-h-11 ${className}`}
    >
      <ArrowUpDown className="size-4" aria-hidden="true" />
      Rotar<span className="max-sm:hidden"> jugadores</span>
    </Button>
  );
}

/**
 * The table seen from the umpire's chair: the net down the middle, the centre line across, side
 * A's half on the left and B's on the right (the other way once the ends changed), each player
 * in their court with S (serves) or R (receives). Until the first point the players are
 * buttons: touched, who serves (and, in doubles, who receives). In a later doubles set, only the
 * pair due to serve (`pickSide`).
 */
function TableView({
  match,
  active,
  serving,
  timeout,
  picked,
  onPick,
  pickSide,
  flipped,
}: {
  match: LiveMatchView;
  active: [Side, Side];
  /** The side that serves the next point (null between sets and at the end). */
  serving: Side | null;
  timeout: { side: Side; left: number } | null;
  /** Doubles: the server touched, while the receiver is picked. */
  picked: LivePlayer | null;
  /** Who serves can be picked now (null: not any more). */
  onPick: ((side: Side, player: Side) => void) | null;
  /** Only this side's players can be touched (a later doubles set); null: both. */
  pickSide: Side | null;
  /** The ends changed: side B on the left half. */
  flipped: boolean;
}) {
  const courts = courtsOf(match, active, flipped);
  const rows: Court[] = ['top', 'bottom'];
  const columns: Side[] = flipped ? [1, 0] : [0, 1];

  return (
    <div className="relative aspect-[16/10] overflow-hidden rounded-xl border-[3px] border-white/85 bg-[radial-gradient(ellipse_at_center,#2a5bb8_0%,#1b4494_55%,#14336f_100%)] shadow-[0_18px_40px_-18px_rgba(20,51,111,0.9)] sm:aspect-[2/1]">
      {/* The centre line (doubles), and the net. */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-white/55"
      />
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-1/2 w-1.5 -translate-x-1/2 bg-[repeating-linear-gradient(0deg,rgba(255,255,255,0.95)_0_3px,rgba(255,255,255,0.55)_3px_6px)] shadow-[0_0_10px_rgba(0,0,0,0.45)]"
      />

      <div className="absolute inset-0 grid grid-cols-2 grid-rows-2">
        {rows.flatMap((row) =>
          columns.map((side) => {
            const player = courts[row][side];
            let role: 'S' | 'R' | null = null;
            // While the receiver is picked, only the server touched is marked.
            if (
              serving !== null &&
              row === rightHand(side, flipped) &&
              (!picked || serving === side)
            ) {
              role = serving === side ? 'S' : 'R';
            }
            let label: string | null = null;
            if (onPick && player !== null && (pickSide === null || pickSide === side)) {
              const name = match.players[side][player] ?? '';
              label = picked && picked.side !== side ? `Recibe ${name}` : `Saca ${name}`;
            }
            return (
              <div
                key={`${row}-${String(side)}`}
                className="flex min-w-0 items-center justify-center p-2 sm:p-3"
              >
                {player !== null && onPick && label ? (
                  <button
                    type="button"
                    aria-label={label}
                    aria-pressed={picked?.side === side && picked.player === player}
                    onClick={() => {
                      onPick(side, player);
                    }}
                    className={`flex max-w-full rounded-xl border-2 px-3 py-2 transition-[background-color,border-color,transform] active:scale-95 motion-reduce:active:scale-100 ${
                      role === 'S'
                        ? 'border-tertiary-300 bg-white/15'
                        : 'border-dashed border-white/50 hover:border-white hover:bg-white/10'
                    }`}
                  >
                    <PlayerTile match={match} side={side} player={player} role={role} />
                  </button>
                ) : (
                  player !== null && (
                    <PlayerTile match={match} side={side} player={player} role={role} />
                  )
                )}
              </div>
            );
          }),
        )}
      </div>

      {timeout && (
        <div
          role="timer"
          aria-live="off"
          className="absolute inset-x-3 top-2 flex animate-unfold items-center gap-2 rounded-xl bg-neutral-950/85 px-3 py-1.5 text-xs text-white shadow-lg sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2"
        >
          <Timer className="size-4 shrink-0 text-tertiary-300" aria-hidden="true" />
          <span className="min-w-0 truncate">Tiempo muerto · {sideName(match, timeout.side)}</span>
          <span className="font-mono font-semibold text-tertiary-300 tabular-nums">
            0:{String(timeout.left).padStart(2, '0')}
          </span>
        </div>
      )}
    </div>
  );
}

/** A player in their court: S or R, name and delegation. */
function PlayerTile({
  match,
  side,
  player,
  role,
}: {
  match: LiveMatchView;
  side: Side;
  player: Side;
  role: 'S' | 'R' | null;
}) {
  const name = match.players[side][player] ?? '';
  const delegation = match.delegations?.[side] ?? '';
  return (
    <span className="flex max-w-full flex-col items-center gap-1 text-center">
      {role && (
        <span
          aria-hidden="true"
          className={`grid size-7 place-items-center rounded-full font-display text-xs font-bold shadow-md sm:size-8 ${
            role === 'S' ? 'bg-tertiary-400 text-neutral-950' : 'bg-white text-neutral-900'
          }`}
        >
          {role}
        </span>
      )}
      <span className="max-w-full truncate font-display text-sm font-semibold text-white drop-shadow sm:text-base">
        {name}
        {role && <span className="sr-only">{role === 'S' ? ' (saca)' : ' (recibe)'}</span>}
      </span>
      {delegation && <span className="text-xs font-semibold text-white/70">{delegation}</span>}
    </span>
  );
}

/** The set's points between the two sides' buttons (the sets won are in the table above). */
function ScorePanel({
  match,
  points,
  order,
}: {
  match: LiveMatchView;
  points: [number, number];
  /** The sides from left to right, as on the table. */
  order: [Side, Side];
}) {
  const { state } = match;
  return (
    <div className="grid grid-cols-2 overflow-hidden rounded-2xl shadow-lg">
      {order.map((side, index) => {
        const won = state.setOver === side || state.winner === side;
        return (
          <span
            key={side}
            aria-live="polite"
            aria-label={`${sideName(match, side)}: ${String(points[side])}`}
            className={`py-3 text-center font-poster text-6xl leading-none text-neutral-950 tabular-nums sm:text-7xl ${
              index === 0 ? 'border-r border-neutral-950/30' : ''
            } ${won ? 'bg-secondary-400' : 'bg-tertiary-400'}`}
          >
            {points[side]}
          </span>
        );
      })}
    </div>
  );
}

/** Round buttons: + the big one, for a thumb. */
const STEP_BUTTON =
  'grid shrink-0 place-items-center rounded-full transition-[background-color,transform] duration-100 select-none active:scale-90 disabled:cursor-not-allowed disabled:opacity-30 disabled:active:scale-100 motion-reduce:active:scale-100';

/**
 * One side's controls, on its side of the table: its cards (the menu to give one; the ones
 * given, touched, taken off), and big + with − toward the middle below.
 */
function SideControls({
  match,
  side,
  left,
  canPoint,
  canMinus,
  cardsOpen,
  onToggleCards,
  onPoint,
  onMinus,
  onCard,
  onRemoveCard,
}: {
  match: LiveMatchView;
  side: Side;
  /** The side plays on the left half of the table (as the umpire sees it). */
  left: boolean;
  canPoint: boolean;
  canMinus: boolean;
  cardsOpen: boolean;
  onToggleCards: () => void;
  onPoint: () => void;
  onMinus: () => void;
  onCard: (card: MatchCard) => void;
  onRemoveCard: (card: MatchCard) => void;
}) {
  const { state } = match;
  const name = sideName(match, side);
  const given = state.cards[side];
  // The card touched, waiting for «Quitar».
  const [removing, setRemoving] = useState<MatchCard | null>(null);
  const asked = removing !== null && given.includes(removing) ? removing : null;

  return (
    <section
      aria-label={name}
      className={`flex min-w-0 flex-col gap-3 md:row-span-2 md:row-start-1 md:justify-between ${
        left ? 'items-start md:col-start-1' : 'items-end md:col-start-3'
      }`}
    >
      <div className={`flex w-full flex-col gap-2 ${left ? 'items-start' : 'items-end'}`}>
        <div className={`flex flex-wrap items-center gap-1.5 ${left ? '' : 'flex-row-reverse'}`}>
          <button
            type="button"
            onClick={onToggleCards}
            aria-expanded={cardsOpen}
            className="h-10 rounded-lg bg-tertiary-600 px-4 font-display text-sm font-semibold text-white shadow-md transition-colors hover:bg-tertiary-500"
          >
            Tarjetas
          </button>
          {given.map((card, index) => (
            <button
              key={index}
              type="button"
              onClick={() => {
                setRemoving(asked === card ? null : card);
              }}
              title={`${CARD_LABEL[card]}: tócala para quitarla`}
              aria-label={`Quitar ${CARD_LABEL[card]} de ${name}`}
              aria-pressed={asked === card}
              className={`rounded px-1.5 py-1 font-display text-[11px] font-bold ${CARD_TONE[card]} ${
                asked === card ? 'ring-2 ring-white ring-offset-1 ring-offset-neutral-950' : ''
              }`}
            >
              {card}
            </button>
          ))}
        </div>
        {cardsOpen && (
          <div className="grid w-full animate-unfold gap-1.5 rounded-2xl border border-white/10 bg-neutral-900 p-2">
            {MATCH_CARDS.map((card) => {
              const blocked = cardBlocked(given, card, match.timeouts[side] !== null);
              return (
                <button
                  key={card}
                  type="button"
                  disabled={blocked !== null}
                  onClick={() => {
                    onCard(card);
                  }}
                  aria-label={`${CARD_LABEL[card]} para ${name}`}
                  className="flex items-center gap-2 rounded-lg px-2 py-2 text-left text-sm text-neutral-100 transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
                >
                  <span
                    aria-hidden="true"
                    className={`grid h-6 w-9 shrink-0 place-items-center rounded font-display text-[10px] font-bold ${CARD_TONE[card]}`}
                  >
                    {card}
                  </span>
                  <span className="min-w-0 flex-1">
                    {CARD_LABEL[card]}
                    {blocked && (
                      <span className="block text-[11px] text-neutral-400">{blocked}</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}
        {asked !== null && (
          <div className="w-full">
            <Confirm
              text={removeCardQuestion(match, side, asked)}
              onCancel={() => {
                setRemoving(null);
              }}
            >
              <Button
                variant="danger"
                onClick={() => {
                  onRemoveCard(asked);
                  setRemoving(null);
                }}
              >
                <Trash2 className="size-4" aria-hidden="true" />
                Quitar
              </Button>
            </Confirm>
          </div>
        )}
      </div>

      <div className={`flex items-center gap-3 ${left ? '' : 'flex-row-reverse'}`}>
        <div className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            disabled={!canPoint}
            onClick={onPoint}
            aria-label={`Punto para ${name}`}
            className={`${STEP_BUTTON} size-24 bg-neutral-100 text-neutral-500 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.8)] hover:bg-white sm:size-32 lg:size-36`}
          >
            <Plus className="size-12 sm:size-16" strokeWidth={2.5} aria-hidden="true" />
          </button>
          <span className="max-w-32 truncate text-center text-xs text-neutral-400 sm:max-w-40">
            {name}
          </span>
        </div>
        <button
          type="button"
          disabled={!canMinus}
          onClick={onMinus}
          aria-label={`Quitar un punto a ${name}`}
          className={`${STEP_BUTTON} size-12 bg-red-700 text-white shadow-md hover:bg-red-600`}
        >
          <Minus className="size-5" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
