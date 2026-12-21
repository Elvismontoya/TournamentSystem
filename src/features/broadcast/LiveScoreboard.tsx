import { Ban, Flag, Minus, Plus, SkipForward, Trash2, Trophy, Undo2, X } from 'lucide-react';
import { useState } from 'react';
import type { LiveMatchNames, LiveMatchView, LiveServe, Side } from '../../api/broadcast.ts';
import { MATCH_CARDS, type MatchCard } from '../../api/types.ts';
import { Button } from '../../components/ui/Button.tsx';
import {
  CARD_LABEL,
  CARD_TONE,
  SIDES,
  cardBlocked,
  other,
  removeCardQuestion,
  sideName,
} from './scoreboardRules.ts';
import { Confirm, NameField, SetEditor } from './ScoreboardParts.tsx';
import { clock, useSetBreak } from './useSetBreak.ts';

/** What the referee can do on the match on air. */
export interface ScoreboardActions {
  point: (side: Side) => void;
  serve: (serve: LiveServe) => void;
  /** Doubles, a later set before its first point: who of the pair due to serve serves first. */
  server: (player: Side) => void;
  card: (side: Side, card: MatchCard) => void;
  /** A card given by mistake taken away (an A takes its AR1 and AR2 with it). */
  removeCard: (side: Side, card: MatchCard) => void;
  /** The set's score as it should be (also a point taken away with −). */
  adjust: (points: [number, number]) => void;
  /** The finished set counts and the next one starts at 0-0. */
  nextSet: () => void;
  /** The same, by itself after the break between sets (if nobody started it already). */
  autoNextSet: () => void;
  /** A closed set corrected (`set`: 0 the first): the sets won and the result follow. */
  editSet: (set: number, points: [number, number]) => void;
  walkover: (side: Side) => void;
  /** The names shown on the scoreboard (only the broadcast's: the tournament keeps its own). */
  rename: (names: LiveMatchNames) => void;
  /** Takes the match off the table: only the broadcast's team (not the table's referee). */
  remove?: () => void;
}

type Panel = 'walkover' | 'remove' | null;

/**
 * The referee's scoreboard of the match on air (Transmisión): who serves first, then a row per
 * side with − points +, the cards and time-out, «Siguiente set» once a set is won, and the
 * corrections. Made to be used on a phone or a computer.
 */
export function LiveScoreboard({
  match,
  actions,
  next,
}: {
  match: LiveMatchView;
  actions: ScoreboardActions;
  /** The next match of the table's queue, once this one is over (null: none programmed). */
  next: { label: string; load: () => void } | null;
}) {
  const { state, rules } = match;
  const { remove } = actions;
  const [panel, setPanel] = useState<Panel>(null);
  // The closed set being corrected (of this match: another one loaded leaves it).
  const [fixing, setFixing] = useState<{ match: string; set: number } | null>(null);
  const editing =
    fixing?.match === match.id && fixing.set < state.sets.length && !state.walkover
      ? fixing.set
      : null;
  const playing = state.started && !state.finished;
  // Once the match ended, the rows show its last set: − on it plays that set again.
  const ended = state.finished && !state.walkover;
  const shown = ended ? (state.sets.at(-1) ?? state.points) : state.points;
  const deciding =
    state.setOver !== null && state.setsWon[state.setOver] + 1 >= Math.ceil(rules.bestOf / 2);
  // A won set: «Siguiente set», or by itself after the break.
  const breakLeft = useSetBreak(match, actions.autoNextSet);
  // Taken off, a finished match goes to «Terminados»; one not finished is deleted. No match
  // before comes back on air.
  let removeText =
    '¿Quitar este partido de la mesa? Se borra su marcador y la mesa queda sin partido al aire.';
  if (state.finished) {
    removeText =
      '¿Sacar este partido del aire? Pasa a Terminados, desde donde puedes volver a abrirlo para corregir su marcador.';
  } else if (match.reference !== null) {
    removeText +=
      ' Vuelve a la lista de programados; lo ya guardado en el torneo se queda (corrígelo en sus grupos o llaves).';
  }
  // Only the broadcast's team writes a match by hand: the referee waits for the next one.
  const noneLeft = remove
    ? 'No hay más partidos programados en esta mesa: escribe uno a mano.'
    : 'No hay más partidos programados en esta mesa.';

  return (
    <div className="flex flex-col gap-4">
      {/* What is played: competition, phase, and the encounter's global above (Equipos). */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-sm text-neutral-300">
          {[match.competition, match.phase].filter(Boolean).join(' · ') || 'Partido'}
        </p>
        <p className="text-xs text-neutral-500">
          Al mejor de {rules.bestOf} · a {rules.gamePoints}
          {match.reference === null && ' · escrito a mano, no se guarda en el torneo'}
        </p>
      </div>
      {match.teams && match.encounterScore && (
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-2xl border border-white/10 bg-neutral-950/50 px-4 py-2.5">
          <span className="truncate text-right font-display text-sm font-semibold text-neutral-100 uppercase">
            {match.teams[0]}
          </span>
          <span className="font-poster text-2xl leading-none text-secondary-300 tabular-nums">
            {match.encounterScore[0]} – {match.encounterScore[1]}
          </span>
          <span className="truncate font-display text-sm font-semibold text-neutral-100 uppercase">
            {match.teams[1]}
          </span>
        </div>
      )}

      {!state.started && !state.finished && (
        <ServePicker
          match={match}
          onPick={actions.serve}
          onWalkover={() => {
            setPanel('walkover');
          }}
        />
      )}

      {(state.started || state.finished) && (
        <div className="flex flex-col gap-3">
          {SIDES.map((side) => (
            <SidePanel
              key={side}
              match={match}
              side={side}
              playing={playing}
              points={shown}
              canMinus={(playing || ended) && shown[side] > 0}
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
              }}
              onRemoveCard={(card) => {
                actions.removeCard(side, card);
              }}
              onRename={(player, name) => {
                const players: [string[], string[]] = [
                  [...match.players[0]],
                  [...match.players[1]],
                ];
                players[side][player] = name;
                actions.rename({ players, delegations: match.delegations });
              }}
            />
          ))}
        </div>
      )}

      {/* A won set stays as it ended until the referee starts the next one (or ends the match). */}
      {playing && state.setOver !== null && (
        <div className="flex animate-unfold flex-col gap-3 rounded-2xl border border-secondary-400/40 bg-secondary-500/10 p-4 sm:flex-row sm:items-center">
          <p className="flex-1 text-sm text-neutral-100">
            {deciding ? 'Partido' : `Set ${String(state.sets.length + 1)}`} para{' '}
            <strong className="font-semibold">{sideName(match, state.setOver)}</strong>{' '}
            <span className="tabular-nums">
              {state.points[state.setOver]}–{state.points[other(state.setOver)]}
            </span>
            .{' '}
            <span className="text-neutral-400">
              {deciding
                ? 'Si el marcador está bien, pulsa «Terminar partido».'
                : 'Pulsa «Siguiente set» cuando empiece el próximo: el set se suma y los puntos vuelven a 0.'}
            </span>
            {breakLeft !== null && (
              <span className="block text-neutral-400">
                {deciding ? 'Si no, el partido se cierra solo en' : 'Si no, empieza solo en'}{' '}
                <span role="timer" className="font-semibold text-tertiary-300 tabular-nums">
                  {clock(breakLeft)}
                </span>
                .
              </span>
            )}
          </p>
          <Button onClick={actions.nextSet}>
            {deciding ? (
              <Flag className="size-4" aria-hidden="true" />
            ) : (
              <SkipForward className="size-4" aria-hidden="true" />
            )}
            {deciding ? 'Terminar partido' : 'Siguiente set'}
          </Button>
        </div>
      )}

      {/* The closed sets: touched, one is corrected. */}
      {state.sets.length > 0 && (
        <ol aria-label="Sets terminados" className="flex flex-wrap gap-1.5">
          {state.sets.map(([a, b], index) => (
            <li key={index}>
              <button
                type="button"
                disabled={state.walkover}
                aria-expanded={editing === index}
                aria-label={`Corregir el set ${String(index + 1)}: ${String(a)}–${String(b)}`}
                title="Toca para corregir este set"
                onClick={() => {
                  setFixing(editing === index ? null : { match: match.id, set: index });
                }}
                className={`rounded-lg border px-2.5 py-1 text-xs text-neutral-300 tabular-nums transition-colors hover:border-white/30 ${
                  editing === index
                    ? 'border-primary-400/60 bg-primary-500/25'
                    : 'border-white/10 bg-neutral-950/50'
                }`}
              >
                Set {index + 1}: <span className={a > b ? 'text-white' : ''}>{a}</span>–
                <span className={b > a ? 'text-white' : ''}>{b}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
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

      {state.finished && state.winner !== null && (
        <div className="flex flex-col gap-3 rounded-2xl border border-secondary-400/40 bg-secondary-500/10 p-4 sm:flex-row sm:items-center">
          <Trophy className="size-6 shrink-0 text-secondary-300" aria-hidden="true" />
          <p className="flex-1 text-sm text-neutral-100">
            Ganó <strong className="font-semibold">{sideName(match, state.winner)}</strong>{' '}
            {state.walkover
              ? 'por W.O.'
              : `${String(state.setsWon[state.winner])}–${String(state.setsWon[other(state.winner)])}`}
            .{' '}
            <span className="text-neutral-400">
              {next ? `Cuando estén listos, pasa al siguiente: ${next.label}.` : noneLeft}
            </span>
          </p>
          {next && (
            <Button onClick={next.load}>
              <SkipForward className="size-4" aria-hidden="true" />
              Siguiente partido
            </Button>
          )}
        </div>
      )}

      {/* A W.O., the match taken off. */}
      <div className="flex flex-wrap gap-2 border-t border-white/10 pt-4">
        <Button
          variant="ghost"
          disabled={state.finished}
          onClick={() => {
            setPanel(panel === 'walkover' ? null : 'walkover');
          }}
        >
          <Ban className="size-4" aria-hidden="true" />
          W.O.
        </Button>
        {remove && state.finished && (
          <Button
            variant="ghost"
            className="ml-auto"
            onClick={() => {
              setPanel(panel === 'remove' ? null : 'remove');
            }}
          >
            <X className="size-4" aria-hidden="true" />
            Sacar del aire
          </Button>
        )}
        {remove && !state.finished && (
          <Button
            variant="ghost"
            className="ml-auto text-red-300 hover:bg-red-500/10 hover:text-red-200"
            onClick={() => {
              setPanel(panel === 'remove' ? null : 'remove');
            }}
          >
            <Trash2 className="size-4" aria-hidden="true" />
            Quitar partido
          </Button>
        )}
      </div>

      {panel === 'walkover' && !state.finished && (
        <Confirm
          text="¿Quién gana por W.O.?"
          onCancel={() => {
            setPanel(null);
          }}
        >
          {SIDES.map((side) => (
            <Button
              key={side}
              variant="soft"
              onClick={() => {
                actions.walkover(side);
                setPanel(null);
              }}
            >
              {sideName(match, side)}
            </Button>
          ))}
        </Confirm>
      )}
      {panel === 'remove' && remove && (
        <Confirm
          text={removeText}
          onCancel={() => {
            setPanel(null);
          }}
        >
          <Button
            variant={state.finished ? 'soft' : 'danger'}
            onClick={() => {
              remove();
              setPanel(null);
            }}
          >
            {state.finished ? 'Sacar del aire' : 'Quitar'}
          </Button>
        </Confirm>
      )}
    </div>
  );
}

/** Round − and + buttons of a side's score: + the bigger one, for a thumb. */
const STEP_BUTTON =
  'grid shrink-0 place-items-center rounded-full transition-[background-color,transform] duration-100 select-none active:scale-90 disabled:cursor-not-allowed disabled:opacity-30 disabled:active:scale-100 motion-reduce:active:scale-100';

/**
 * One side, in a row: its players (who serves, who receives) and sets, then − points +; its
 * cards below.
 */
function SidePanel({
  match,
  side,
  playing,
  points,
  canMinus,
  onPoint,
  onMinus,
  onCard,
  onRemoveCard,
  onRename,
}: {
  match: LiveMatchView;
  side: Side;
  /** The match is being played (serve picked, not over). */
  playing: boolean;
  /** The score shown: the set's (or, once the match ended, its last set's). */
  points: [number, number];
  /** − can take a point away (also from an ended match, not from a W.O.). */
  canMinus: boolean;
  onPoint: () => void;
  onMinus: () => void;
  onCard: (card: MatchCard) => void;
  onRemoveCard: (card: MatchCard) => void;
  /** A player's name fixed (only for the broadcast). */
  onRename: (player: number, name: string) => void;
}) {
  const { state } = match;
  const name = sideName(match, side);
  // The card tapped, waiting for «Quitar».
  const [removing, setRemoving] = useState<MatchCard | null>(null);
  const asked = removing !== null && state.cards[side].includes(removing) ? removing : null;
  const won = state.winner === side || state.setOver === side;
  return (
    <section
      aria-label={name}
      className={`flex min-w-0 flex-col gap-3 rounded-3xl border p-3 sm:p-4 ${
        won ? 'border-secondary-400/60 bg-secondary-500/10' : 'border-white/10 bg-neutral-900/60'
      }`}
    >
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <ul className="flex flex-col gap-0.5">
            {match.players[side].map((player, index) => {
              const serving = state.server?.side === side && state.server.player === index;
              const receiving = state.receiver?.side === side && state.receiver.player === index;
              return (
                <li key={index} className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={`size-2.5 shrink-0 rounded-full ${
                      serving
                        ? 'bg-secondary-300 shadow-[0_0_8px] shadow-secondary-300'
                        : 'bg-transparent'
                    }`}
                  />
                  {/* Keyed by the name: a name changed elsewhere shows up here. */}
                  <NameField
                    key={player}
                    name={player}
                    serving={serving}
                    onRename={(value) => {
                      onRename(index, value);
                    }}
                  />
                  {serving && <span className="sr-only">(saca)</span>}
                  {receiving && match.rules.doubles && (
                    <span className="shrink-0 text-[11px] text-neutral-500">recibe</span>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="pl-[18px] text-xs text-neutral-400">
            Sets <strong className="text-sm text-white tabular-nums">{state.setsWon[side]}</strong>
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            disabled={!canMinus}
            onClick={onMinus}
            aria-label={`Quitar un punto a ${name}`}
            className={`${STEP_BUTTON} size-11 border border-white/20 text-neutral-200 hover:bg-white/10 sm:size-12`}
          >
            <Minus className="size-5" aria-hidden="true" />
          </button>
          <span
            aria-live="polite"
            className="min-w-[2ch] text-center font-poster text-6xl leading-none text-white tabular-nums sm:text-7xl"
          >
            {points[side]}
          </span>
          <button
            type="button"
            disabled={!playing || state.setOver !== null}
            onClick={onPoint}
            aria-label={`Punto para ${name}`}
            className={`${STEP_BUTTON} size-14 bg-primary-500 text-white shadow-md hover:bg-primary-400 sm:size-16`}
          >
            <Plus className="size-7" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {MATCH_CARDS.map((card) => {
          const blocked = cardBlocked(state.cards[side], card, match.timeouts[side] !== null);
          return (
            <button
              key={card}
              type="button"
              disabled={blocked !== null}
              onClick={() => {
                onCard(card);
              }}
              title={blocked ?? CARD_LABEL[card]}
              aria-label={`${CARD_LABEL[card]} para ${sideName(match, side)}`}
              className="h-9 rounded-lg border border-white/10 font-display text-xs font-semibold text-neutral-200 transition-colors hover:border-white/30 hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {card}
            </button>
          );
        })}
      </div>
      {state.cards[side].length > 0 && (
        <ul aria-label="Tarjetas (tócala para quitarla)" className="flex flex-wrap gap-1">
          {state.cards[side].map((card, index) => (
            <li key={index}>
              <button
                type="button"
                onClick={() => {
                  setRemoving(asked === card ? null : card);
                }}
                title={`${CARD_LABEL[card]}: tócala para quitarla`}
                aria-label={`Quitar ${CARD_LABEL[card]} de ${name}`}
                aria-pressed={asked === card}
                className={`rounded px-1.5 py-0.5 font-display text-[10px] font-bold transition-[opacity,box-shadow] hover:opacity-80 ${CARD_TONE[card]} ${
                  asked === card ? 'ring-2 ring-white ring-offset-1 ring-offset-neutral-900' : ''
                }`}
              >
                {card}
              </button>
            </li>
          ))}
        </ul>
      )}
      {asked !== null && (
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
      )}
    </section>
  );
}

/**
 * Who serves first, as the referee's draw gave it: a player to serve and, in doubles, a player
 * of the other pair to receive.
 */
function ServePicker({
  match,
  onPick,
  onWalkover,
}: {
  match: LiveMatchView;
  onPick: (serve: LiveServe) => void;
  onWalkover: () => void;
}) {
  const doubles = match.rules.doubles;
  // Doubles: the server chosen, waiting for the receiver.
  const [server, setServer] = useState<{ side: Side; player: Side } | null>(null);

  const choose = (side: Side, player: Side) => {
    if (!doubles) {
      onPick({ side, server: 0, receiver: 0 });
      return;
    }
    if (!server) {
      setServer({ side, player });
      return;
    }
    onPick({ side: server.side, server: server.player, receiver: player });
  };
  const sides = server ? [other(server.side)] : SIDES;

  return (
    <div className="flex flex-col gap-3 rounded-3xl border border-white/10 bg-neutral-900/60 p-4">
      <p className="font-display text-sm font-semibold text-white">
        {server ? '¿Quién recibe primero?' : '¿Quién saca primero?'}
      </p>
      <p className="-mt-2 text-xs text-neutral-400">
        {server
          ? `Saca ${match.players[server.side][server.player] ?? ''}. Elige quién de la otra pareja recibe.`
          : 'Según el sorteo del árbitro.'}
      </p>
      <div className={`grid gap-2 ${sides.length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {sides.map((side) => (
          <div key={side} className="flex flex-col gap-2">
            {match.players[side].map((player, index) => (
              <Button
                key={index}
                variant="soft"
                className="min-h-14 py-2"
                onClick={() => {
                  choose(side, index === 0 ? 0 : 1);
                }}
              >
                {player}
              </Button>
            ))}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {server && (
          <Button
            variant="ghost"
            onClick={() => {
              setServer(null);
            }}
          >
            <Undo2 className="size-4" aria-hidden="true" />
            Cambiar quién saca
          </Button>
        )}
        <Button variant="ghost" onClick={onWalkover}>
          <Ban className="size-4" aria-hidden="true" />
          No se juega (W.O.)
        </Button>
      </div>
    </div>
  );
}
