import { Ban, Check, PenLine, Plus, SkipForward, Trash2, Trophy, Undo2, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { LiveMatchView, LiveServe, Side } from '../../api/broadcast.ts';
import { MATCH_CARDS, type MatchCard } from '../../api/types.ts';
import { Button } from '../../components/ui/Button.tsx';
import { Input } from '../../components/ui/form.tsx';

/** What the referee can do on the match on air. */
export interface ScoreboardActions {
  point: (side: Side) => void;
  serve: (serve: LiveServe) => void;
  card: (side: Side, card: MatchCard) => void;
  undo: () => void;
  adjust: (points: [number, number]) => void;
  walkover: (side: Side) => void;
  remove: () => void;
}

const SIDES = [0, 1] as const;

const other = (side: Side): Side => (side === 0 ? 1 : 0);

/** A side as named on the scoreboard: its player, or the pair ("Ana / Eva"). */
const sideName = (match: LiveMatchView, side: Side) => match.players[side].join(' / ');

const CARD_LABEL: Record<MatchCard, string> = {
  A: 'Amarilla',
  AR1: 'Amarilla y roja (1 punto)',
  AR2: 'Amarilla y roja (2 puntos)',
  TO: 'Tiempo muerto',
};

/** The card's colours: yellow; yellow and red; the time-out in white. */
const CARD_TONE: Record<MatchCard, string> = {
  A: 'bg-yellow-400 text-neutral-950',
  AR1: 'bg-linear-to-r from-yellow-400 from-50% to-red-500 to-50% text-neutral-950',
  AR2: 'bg-linear-to-r from-yellow-400 from-50% to-red-500 to-50% text-neutral-950',
  TO: 'bg-white text-neutral-950',
};

type Panel = 'adjust' | 'walkover' | 'remove' | null;

/**
 * The referee's scoreboard of the match on air (Transmisión): who serves first, then a big
 * button per side for each point, the cards and time-out, and the corrections. Made to be used
 * on a phone or a computer.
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
  const [panel, setPanel] = useState<Panel>(null);
  const playing = state.started && !state.finished;

  return (
    <div className="flex flex-col gap-4">
      {/* What is played: competition, phase, and the encounter's global above (Equipos). */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-sm text-neutral-300">
          {[match.competition, match.phase].filter(Boolean).join(' · ') || 'Partido'}
        </p>
        <p className="text-xs text-neutral-500">
          Al mejor de {rules.bestOf} · a {rules.gamePoints}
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
        <div className="grid grid-cols-2 gap-3">
          {SIDES.map((side) => (
            <SidePanel
              key={side}
              match={match}
              side={side}
              disabled={!playing}
              onPoint={() => {
                actions.point(side);
              }}
              onCard={(card) => {
                actions.card(side, card);
              }}
            />
          ))}
        </div>
      )}

      {state.sets.length > 0 && (
        <ol aria-label="Sets terminados" className="flex flex-wrap gap-1.5">
          {state.sets.map(([a, b], index) => (
            <li
              key={index}
              className="rounded-full border border-white/10 bg-neutral-950/50 px-3 py-1 text-xs text-neutral-300 tabular-nums"
            >
              Set {index + 1}: <span className={a > b ? 'text-white' : ''}>{a}</span>–
              <span className={b > a ? 'text-white' : ''}>{b}</span>
            </li>
          ))}
        </ol>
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
              {next
                ? `Cuando estén listos, pasa al siguiente: ${next.label}.`
                : 'No hay más partidos programados en esta mesa: escribe uno a mano.'}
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

      {/* Corrections: the last change undone, the set's score fixed, a W.O., the match taken off. */}
      <div className="flex flex-wrap gap-2 border-t border-white/10 pt-4">
        <Button variant="outlined" disabled={!match.canUndo} onClick={actions.undo}>
          <Undo2 className="size-4" aria-hidden="true" />
          Deshacer
        </Button>
        <Button
          variant="ghost"
          disabled={!playing}
          onClick={() => {
            setPanel(panel === 'adjust' ? null : 'adjust');
          }}
        >
          <PenLine className="size-4" aria-hidden="true" />
          Corregir puntos
        </Button>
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
      </div>

      {panel === 'adjust' && playing && (
        <AdjustForm
          match={match}
          onSave={(points) => {
            actions.adjust(points);
            setPanel(null);
          }}
          onCancel={() => {
            setPanel(null);
          }}
        />
      )}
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
      {panel === 'remove' && (
        <Confirm
          text="¿Quitar este partido de la mesa? Se pierde su marcador; el partido anterior vuelve al aire."
          onCancel={() => {
            setPanel(null);
          }}
        >
          <Button
            variant="danger"
            onClick={() => {
              actions.remove();
              setPanel(null);
            }}
          >
            Quitar
          </Button>
        </Confirm>
      )}
    </div>
  );
}

/** One side: its players (who serves, who receives), sets, the points button and the cards. */
function SidePanel({
  match,
  side,
  disabled,
  onPoint,
  onCard,
}: {
  match: LiveMatchView;
  side: Side;
  disabled: boolean;
  onPoint: () => void;
  onCard: (card: MatchCard) => void;
}) {
  const { state } = match;
  const won = state.winner === side;
  return (
    <section
      aria-label={sideName(match, side)}
      className={`flex min-w-0 flex-col gap-3 rounded-3xl border p-3 sm:p-4 ${
        won ? 'border-secondary-400/60 bg-secondary-500/10' : 'border-white/10 bg-neutral-900/60'
      }`}
    >
      <ul className="flex min-h-11 flex-col justify-center gap-0.5">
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
              <span
                className={`truncate text-sm sm:text-base ${serving ? 'font-semibold text-white' : 'text-neutral-300'}`}
              >
                {player}
              </span>
              {serving && <span className="sr-only">(saca)</span>}
              {receiving && match.rules.doubles && (
                <span className="shrink-0 text-[11px] text-neutral-500">recibe</span>
              )}
            </li>
          );
        })}
      </ul>

      {/* The point: the whole score is the button (big, for a thumb). */}
      <button
        type="button"
        disabled={disabled}
        onClick={onPoint}
        aria-label={`Punto para ${sideName(match, side)}`}
        className="group relative grid aspect-[4/3] place-items-center rounded-2xl bg-primary-600/15 ring-1 ring-primary-400/30 transition-[background-color,transform] duration-100 ring-inset select-none hover:bg-primary-600/25 active:scale-[0.97] disabled:cursor-default disabled:bg-neutral-950/50 disabled:ring-white/10 disabled:active:scale-100 motion-reduce:active:scale-100"
      >
        <span className="font-poster text-[clamp(4rem,14vw,8rem)] leading-none text-white tabular-nums">
          {state.points[side]}
        </span>
        <span className="absolute top-2 left-3 text-xs text-neutral-400">
          Sets <strong className="text-base text-white tabular-nums">{state.setsWon[side]}</strong>
        </span>
        {!disabled && (
          <span className="absolute right-2 bottom-2 grid size-8 place-items-center rounded-full bg-primary-500 text-white shadow-md">
            <Plus className="size-4" aria-hidden="true" />
          </span>
        )}
      </button>

      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {MATCH_CARDS.map((card) => {
          const used = card === 'TO' && match.timeouts[side] !== null;
          return (
            <button
              key={card}
              type="button"
              disabled={used}
              onClick={() => {
                onCard(card);
              }}
              title={used ? 'Ya pidió su tiempo muerto' : CARD_LABEL[card]}
              aria-label={`${CARD_LABEL[card]} para ${sideName(match, side)}`}
              className="h-9 rounded-lg border border-white/10 font-display text-xs font-semibold text-neutral-200 transition-colors hover:border-white/30 hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {card}
            </button>
          );
        })}
      </div>
      {state.cards[side].length > 0 && (
        <ul aria-label="Tarjetas" className="flex flex-wrap gap-1">
          {state.cards[side].map((card, index) => (
            <li
              key={index}
              title={CARD_LABEL[card]}
              className={`rounded px-1.5 py-0.5 font-display text-[10px] font-bold ${CARD_TONE[card]}`}
            >
              {card}
            </li>
          ))}
        </ul>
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

/** The score of the set being played, as the referee says it is. */
function AdjustForm({
  match,
  onSave,
  onCancel,
}: {
  match: LiveMatchView;
  onSave: (points: [number, number]) => void;
  onCancel: () => void;
}) {
  const [values, setValues] = useState<[string, string]>([
    String(match.state.points[0]),
    String(match.state.points[1]),
  ]);
  const parsed = values.map((value) => Number(value));
  const valid = parsed.every((value) => Number.isInteger(value) && value >= 0 && value <= 99);

  const submit = (event: { preventDefault: () => void }) => {
    event.preventDefault();
    if (valid) onSave([parsed[0] ?? 0, parsed[1] ?? 0]);
  };

  return (
    <form
      onSubmit={submit}
      className="flex animate-unfold flex-col gap-3 rounded-2xl border border-white/10 bg-neutral-950/50 p-4"
    >
      <p className="text-sm text-neutral-300">Puntos del set que se está jugando:</p>
      <div className="grid grid-cols-2 gap-3">
        {SIDES.map((side) => (
          <label key={side} className="min-w-0 text-xs text-neutral-400">
            <span className="block truncate">{sideName(match, side)}</span>
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              max={99}
              value={values[side]}
              onChange={(event) => {
                const value = event.target.value;
                setValues((current) => (side === 0 ? [value, current[1]] : [current[0], value]));
              }}
              className="text-center font-poster text-2xl"
            />
          </label>
        ))}
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={!valid}>
          <Check className="size-4" aria-hidden="true" />
          Guardar
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

function Confirm({
  text,
  onCancel,
  children,
}: {
  text: string;
  onCancel: () => void;
  children: ReactNode;
}) {
  return (
    <div className="flex animate-unfold flex-col gap-3 rounded-2xl border border-white/10 bg-neutral-950/50 p-4">
      <p className="text-sm text-neutral-200">{text}</p>
      <div className="flex flex-wrap gap-2">
        {children}
        <Button variant="ghost" onClick={onCancel}>
          <X className="size-4" aria-hidden="true" />
          Cancelar
        </Button>
      </div>
    </div>
  );
}
