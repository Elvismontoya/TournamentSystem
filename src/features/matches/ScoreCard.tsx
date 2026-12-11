import { Lock } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  MATCH_CARDS,
  type GivenCard,
  type MatchCard,
  type MatchCards,
  type MatchResult,
  type MatchSummary,
  type Participant,
  type Scoring,
  type SetScore,
  isPair,
  participantBib,
  participantDelegation,
  participantName,
  playersOf,
} from '../../api/types.ts';
import { Badge } from '../../components/ui/Badge.tsx';
import { PlayerBib } from '../groupStage/PlayerBadges.tsx';

// Scoresheet for one match (group or knockout): set-by-set inputs, W.O. and the result.
// Winners and valid sets come from the server; this only shows them and sends changes.

/** `winner` is the set winner as computed by the server (null = invalid or incomplete). */
function setInputClass(set: SetScore, side: 0 | 1, winner: 0 | 1 | null, compact: boolean): string {
  // Narrower boxes at best of 7, so the seven sets fit in the card.
  const base = `h-9 ${compact ? 'w-8' : 'w-10'} rounded-md border text-center font-display text-sm tabular-nums focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30 focus:outline-none disabled:opacity-40`;
  const complete = set[0] !== null && set[1] !== null;
  if (winner === side)
    return `${base} border-secondary-500/40 bg-secondary-500/15 font-bold text-white`;
  if (complete && winner === null) return `${base} border-red-500/60 bg-red-500/10 text-red-200`;
  return `${base} border-neutral-700 bg-neutral-850 text-neutral-200`;
}

const CARD_NAMES: Record<MatchCard, string> = {
  A: 'Amarilla',
  AR1: 'Amarilla/Roja (1 punto)',
  AR2: 'Amarilla/Roja (2 puntos)',
  TO: 'Tiempo fuera',
};

/** A card as the umpire shows it: yellow, yellow and red, or the time-out letter. */
function CardChip({
  card,
  reason = null,
  size = 'sm',
}: {
  card: MatchCard;
  /** Why it was given (shown on hover). */
  reason?: string | null;
  size?: 'sm' | 'md';
}) {
  const box = size === 'sm' ? 'h-4 min-w-4 text-[9px]' : 'h-6 min-w-7 text-[11px]';
  const tone =
    card === 'A'
      ? 'bg-yellow-400 text-neutral-950'
      : card === 'TO'
        ? 'bg-neutral-200 text-neutral-950'
        : 'bg-[linear-gradient(135deg,#facc15_50%,#dc2626_50%)] text-neutral-950';
  return (
    <span
      title={reason ? `${CARD_NAMES[card]}: ${reason}` : CARD_NAMES[card]}
      className={`inline-grid place-items-center rounded-[3px] px-0.5 font-display font-bold leading-none ${box} ${tone}`}
    >
      {card}
    </span>
  );
}

/** Can this card be given now (AR1 after A, AR2 after AR1)? */
const cardAllowed = (card: MatchCard, given: MatchCard[]) =>
  card === 'AR1' ? given.includes('A') : card === 'AR2' ? given.includes('AR1') : true;

/** Longest reason of a card (as the server takes it). */
const MAX_REASON = 200;

export interface ScoreCardSide {
  /** The player, or the pair in doubles. */
  player: Participant;
  /** Shown before the Nr. (e.g. the player's number inside the group). */
  badge?: ReactNode;
}

interface ScoreCardProps {
  /** Left part of the top row (match number, time, round…). */
  header: ReactNode;
  /** Screen reader caption for the score table. */
  caption: string;
  sides: readonly [ScoreCardSide, ScoreCardSide];
  match: { result: MatchResult; summary: MatchSummary; setWinners: (0 | 1 | null)[] };
  /** What a walkover means with the current rules. */
  walkoverText: string;
  /** When set, the match is read-only and this explains why. */
  lockedReason?: string;
  /** Seen by someone who can't edit it (not the organizer): scores shown, no W.O. buttons. */
  readOnly?: boolean;
  /** "points": one box per set; "sets": only the final score (3-1). */
  scoring: Scoring;
  onSet: (setIndex: number, side: 0 | 1, value: number | null) => void;
  /** Final score in sets (scoring "sets"). */
  onScore: (side: 0 | 1, value: number | null) => void;
  onWalkover: (absent: 0 | 1 | null) => void;
  /** Cards and time-out of each side (A, AR1, AR2, TO). */
  cards?: MatchCards;
  /** Saves one side's cards (left out: they can't be changed here). */
  onCards?: (side: 0 | 1, cards: GivenCard[]) => void;
  /** A player's Nr. being searched: highlighted where it shows. */
  highlightBib?: number | null;
}

/** Score box for the final score: green for the winner, red when the score isn't possible. */
function scoreInputClass(winner: boolean, invalid: boolean): string {
  const base =
    'h-10 w-14 rounded-md border text-center font-display text-lg font-bold tabular-nums focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30 focus:outline-none disabled:opacity-40';
  if (winner) return `${base} border-secondary-500/40 bg-secondary-500/15 text-white`;
  if (invalid) return `${base} border-red-500/60 bg-red-500/10 text-red-200`;
  return `${base} border-neutral-700 bg-neutral-850 text-neutral-200`;
}

const digitsValue = (text: string): number | null => {
  const digits = text.replace(/\D/g, '');
  return digits === '' ? null : Number(digits);
};

export function ScoreCard({
  header,
  caption,
  sides,
  match,
  walkoverText,
  lockedReason,
  readOnly = false,
  scoring,
  onSet,
  onScore,
  onWalkover,
  cards = [[], []],
  onCards,
  highlightBib = null,
}: ScoreCardProps) {
  const [choosingWalkover, setChoosingWalkover] = useState(false);
  const [givingCards, setGivingCards] = useState(false);
  const canGiveCards = onCards !== undefined && !readOnly;
  // A warning card being given: its reason is asked before saving it.
  const [asking, setAsking] = useState<{ side: 0 | 1; card: MatchCard } | null>(null);
  const [reason, setReason] = useState('');
  // The reason box takes the focus when it opens.
  const reasonInput = useRef<HTMLInputElement>(null);
  // The set boxes, by "set-side": Tab and Enter go set by set as the paper sheet reads
  // (S1 player 1 → S1 player 2 → S2 player 1…), not down one player's row first.
  const setInputs = useRef(new Map<string, HTMLInputElement>());
  const moveFromSet = (setIndex: number, side: 0 | 1, back: boolean): boolean => {
    const order: string[] = [];
    for (let index = 0; index < match.result.sets.length; index++) {
      order.push(`${String(index)}-0`, `${String(index)}-1`);
    }
    const here = order.indexOf(`${String(setIndex)}-${String(side)}`);
    const step = back ? -1 : 1;
    for (let at = here + step; at >= 0 && at < order.length; at += step) {
      const box = setInputs.current.get(order.at(at) ?? '');
      if (box && !box.disabled) {
        box.focus();
        box.select();
        return true;
      }
    }
    return false;
  };
  useEffect(() => {
    if (asking) reasonInput.current?.focus();
  }, [asking]);
  const save = (side: 0 | 1, next: GivenCard[]) => {
    onCards?.(
      side,
      MATCH_CARDS.flatMap((card) => next.filter((given) => given.card === card)),
    );
  };
  const toggleCard = (side: 0 | 1, card: MatchCard) => {
    const given = cards[side];
    if (given.some((entry) => entry.card === card)) {
      // Taking one out takes the ones after it too (AR2 needs AR1, AR1 needs A).
      save(
        side,
        given.filter(
          ({ card: other }) =>
            other !== card &&
            !(card === 'A' && (other === 'AR1' || other === 'AR2')) &&
            !(card === 'AR1' && other === 'AR2'),
        ),
      );
      if (asking?.side === side) setAsking(null);
    } else if (card === 'TO') {
      save(side, [...given, { card, reason: null }]);
    } else {
      setAsking({ side, card });
      setReason('');
    }
  };
  const giveAsked = () => {
    if (!asking) return;
    const text = reason.trim();
    save(asking.side, [
      ...cards[asking.side],
      { card: asking.card, reason: text === '' ? null : text },
    ]);
    setAsking(null);
    setReason('');
  };
  const { summary } = match;
  const { sets } = match.result;
  const score = match.result.score ?? [null, null];
  const locked = lockedReason !== undefined;
  const bySets = scoring === 'sets';
  // More than 5 sets (best of 7): narrower boxes and name column, so the card doesn't scroll.
  const compact = sets.length > 5;
  const cellPadding = compact ? 'px-px' : 'px-0.5';
  // Both sides typed but the server doesn't count it (e.g. 2-1 at best of 5).
  const invalidScore =
    bySets && score[0] !== null && score[1] !== null && !summary.finished && !summary.walkover;

  let status = <Badge>Pendiente</Badge>;
  if (summary.walkover) status = <Badge tone="tertiary">W.O.</Badge>;
  else if (summary.finished) status = <Badge tone="secondary">Finalizado</Badge>;
  else if (summary.started) status = <Badge tone="tertiary">En juego</Badge>;

  const setWalkover = (absent: 0 | 1 | null) => {
    onWalkover(absent);
    setChoosingWalkover(false);
  };

  return (
    <li className="rounded-3xl border border-white/10 bg-neutral-900/45 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">{header}</div>
        <div className="flex items-center gap-2">
          {canGiveCards && (
            <button
              type="button"
              aria-expanded={givingCards}
              onClick={() => {
                setGivingCards((open) => !open);
              }}
              title="Amonestaciones y tiempo fuera"
              className={`flex items-center gap-1 rounded-md border px-2 py-0.5 font-display text-xs font-semibold transition-colors ${
                givingCards
                  ? 'border-yellow-400/60 text-yellow-300'
                  : 'border-neutral-700 text-neutral-300 hover:border-yellow-400/60 hover:text-yellow-300'
              }`}
            >
              <span
                aria-hidden="true"
                className="inline-block h-3 w-2 rounded-[2px] bg-yellow-400"
              />
              Tarjetas
            </button>
          )}
          {readOnly ? null : locked ? (
            <span title={lockedReason} className="text-neutral-500">
              <Lock className="size-4" aria-hidden="true" />
              <span className="sr-only">{lockedReason}</span>
            </span>
          ) : summary.walkover ? (
            <button
              type="button"
              onClick={() => {
                setWalkover(null);
              }}
              className="rounded-md px-2 py-0.5 text-xs font-medium text-neutral-400 hover:bg-neutral-800 hover:text-white"
            >
              Deshacer W.O.
            </button>
          ) : (
            <button
              type="button"
              aria-expanded={choosingWalkover}
              onClick={() => {
                setChoosingWalkover((open) => !open);
              }}
              title="Registrar que un jugador no se presentó"
              className="rounded-md border border-neutral-700 px-2 py-0.5 font-display text-xs font-semibold text-neutral-300 hover:border-tertiary-500/60 hover:text-tertiary-300"
            >
              W.O.
            </button>
          )}
          {status}
        </div>
      </div>

      {choosingWalkover && !summary.walkover && !locked && !readOnly && (
        <div className="mt-3 rounded-xl border border-tertiary-500/40 bg-tertiary-500/10 p-3">
          <p className="text-sm font-medium text-tertiary-200">¿Quién no se presentó?</p>
          <p className="mt-0.5 text-xs text-neutral-400">{walkoverText}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {sides.map(({ player }, side) => (
              <button
                key={player.id}
                type="button"
                onClick={() => {
                  setWalkover(side === 0 ? 0 : 1);
                }}
                className="rounded-lg border border-tertiary-500/50 px-3 py-1.5 text-sm text-neutral-100 hover:bg-tertiary-500/20"
              >
                {participantName(player)}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setChoosingWalkover(false);
              }}
              className="rounded-lg px-3 py-1.5 text-sm text-neutral-400 hover:text-white"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {givingCards && canGiveCards && (
        <div className="mt-3 rounded-xl border border-yellow-400/40 bg-yellow-400/5 p-3">
          <p className="text-xs text-neutral-400">
            Toca para dar o quitar; en A, AR1 y AR2 escribe la razón. AR1 va después de la amarilla
            y AR2 después de AR1; los puntos de castigo se anotan en el set. TO: un tiempo fuera por
            jugador.
          </p>
          <div className="mt-2 flex flex-col gap-3">
            {sides.map(({ player }, index) => {
              const side = index === 0 ? 0 : 1;
              const given = cards[side];
              const givenCards = given.map((entry) => entry.card);
              const withReason = given.filter((entry) => entry.reason);
              return (
                <div key={player.id} className="flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-sm text-neutral-200">
                      {participantName(player)}
                    </span>
                    {MATCH_CARDS.map((card) => {
                      const on = givenCards.includes(card);
                      const allowed = on || cardAllowed(card, givenCards);
                      const choosing = asking?.side === side && asking.card === card;
                      return (
                        <button
                          key={card}
                          type="button"
                          aria-pressed={on}
                          disabled={!allowed}
                          onClick={() => {
                            toggleCard(side, card);
                          }}
                          title={`${CARD_NAMES[card]}${allowed ? '' : ' (primero la anterior)'}`}
                          className={`rounded-md p-0.5 transition ${
                            on
                              ? 'ring-2 ring-white/80'
                              : choosing
                                ? 'ring-2 ring-yellow-400'
                                : 'opacity-35 hover:opacity-80 disabled:opacity-15 disabled:hover:opacity-15'
                          }`}
                        >
                          <CardChip card={card} size="md" />
                        </button>
                      );
                    })}
                  </div>

                  {/* The reason of the card being given. */}
                  {asking?.side === side && (
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        giveAsked();
                      }}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <input
                        type="text"
                        ref={reasonInput}
                        value={reason}
                        maxLength={MAX_REASON}
                        onChange={(event) => {
                          setReason(event.target.value);
                        }}
                        placeholder={`Razón de la ${CARD_NAMES[asking.card].toLowerCase()}`}
                        aria-label={`Razón de la tarjeta ${asking.card} a ${participantName(player)}`}
                        className="h-9 min-w-0 flex-1 rounded-lg border border-yellow-400/50 bg-neutral-950/60 px-3 text-sm text-neutral-100 placeholder:text-neutral-500 focus:border-yellow-300 focus:ring-2 focus:ring-yellow-300/30 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="h-9 rounded-lg bg-yellow-400 px-3 font-display text-xs font-semibold text-neutral-950 hover:bg-yellow-300"
                      >
                        Dar {asking.card}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAsking(null);
                        }}
                        className="h-9 rounded-lg px-2 text-xs text-neutral-400 hover:text-white"
                      >
                        Cancelar
                      </button>
                    </form>
                  )}

                  {withReason.length > 0 && (
                    <ul className="flex flex-col gap-1 pl-1">
                      {withReason.map((entry) => (
                        <li
                          key={entry.card}
                          className="flex items-start gap-2 text-xs text-neutral-300"
                        >
                          <CardChip card={entry.card} />
                          <span className="min-w-0 break-words">{entry.reason}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="font-display text-xs text-neutral-500">
              <th scope="col" className="pb-1 text-left font-medium">
                {sides.some(({ player }) => isPair(player)) ? 'Pareja' : 'Jugador'}
              </th>
              {!bySets &&
                sets.map((_, setIndex) => (
                  <th key={setIndex} scope="col" className={`${cellPadding} pb-1 font-medium`}>
                    S{setIndex + 1}
                  </th>
                ))}
              <th scope="col" className="pb-1 pl-2 text-right font-medium">
                Sets
              </th>
            </tr>
          </thead>
          <tbody>
            {sides.map(({ player, badge }, side) => {
              const isWinner = summary.winner === side;
              return (
                <tr key={player.id}>
                  <th
                    scope="row"
                    className={`w-full ${compact ? 'min-w-28' : 'min-w-36'} py-1 pr-2 text-left font-normal`}
                  >
                    <span className="flex items-center gap-2">
                      {badge}
                      <PlayerBib
                        value={participantBib(player)}
                        highlight={playersOf(player).some(({ bib }) => bib === highlightBib)}
                      />
                      <span className="flex min-w-0 flex-col leading-tight">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span
                            className={`truncate ${isWinner ? 'font-semibold text-white' : 'text-neutral-200'}`}
                          >
                            {participantName(player)}
                          </span>
                          {cards[side === 0 ? 0 : 1].map(({ card, reason: why }) => (
                            <CardChip key={card} card={card} reason={why} />
                          ))}
                        </span>
                        <span className="truncate text-xs text-neutral-500">
                          {participantDelegation(player)}
                        </span>
                      </span>
                    </span>
                  </th>
                  {summary.walkover && !bySets && (
                    <td colSpan={sets.length} className="px-1 py-1 text-center">
                      {isWinner ? (
                        <span className="text-xs font-medium whitespace-nowrap text-secondary-400">
                          Gana por W.O.
                        </span>
                      ) : (
                        <span className="rounded bg-tertiary-500/15 px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-tertiary-300">
                          No se presentó
                        </span>
                      )}
                    </td>
                  )}
                  {!summary.walkover &&
                    !bySets &&
                    sets.map((set, setIndex) => {
                      const disabled =
                        locked ||
                        (summary.finished && setIndex >= summary.decidedSets && set[side] === null);
                      return (
                        <td key={setIndex} className={`${cellPadding} py-1 text-center`}>
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={3}
                            value={set[side] ?? ''}
                            disabled={disabled}
                            readOnly={readOnly}
                            tabIndex={readOnly ? -1 : undefined}
                            aria-label={`${participantName(player)}, set ${String(setIndex + 1)}`}
                            ref={(box) => {
                              const key = `${String(setIndex)}-${String(side)}`;
                              if (box) setInputs.current.set(key, box);
                              else setInputs.current.delete(key);
                            }}
                            onKeyDown={(event) => {
                              // Tab / Shift+Tab / Enter: next or previous box, set by set. Off
                              // the last box, Tab leaves the card as usual.
                              const enter = event.key === 'Enter';
                              if (event.key !== 'Tab' && !enter) return;
                              if (moveFromSet(setIndex, side === 0 ? 0 : 1, event.shiftKey)) {
                                event.preventDefault();
                              } else if (enter) {
                                event.currentTarget.blur();
                              }
                            }}
                            onChange={(event) => {
                              const digits = event.target.value.replace(/\D/g, '');
                              onSet(
                                setIndex,
                                side === 0 ? 0 : 1,
                                digits === '' ? null : Number(digits),
                              );
                            }}
                            className={setInputClass(
                              set,
                              side === 0 ? 0 : 1,
                              match.setWinners[setIndex] ?? null,
                              compact,
                            )}
                          />
                        </td>
                      );
                    })}
                  {bySets && !summary.walkover ? (
                    <td className="py-1 pl-2 text-right">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={score[side] ?? ''}
                        disabled={locked}
                        readOnly={readOnly}
                        tabIndex={readOnly ? -1 : undefined}
                        aria-label={`${participantName(player)}, sets ganados`}
                        onChange={(event) => {
                          onScore(side === 0 ? 0 : 1, digitsValue(event.target.value));
                        }}
                        className={scoreInputClass(isWinner, invalidScore)}
                      />
                    </td>
                  ) : (
                    <td
                      className={`py-1 pl-2 text-right font-display text-xl font-bold tabular-nums ${
                        isWinner ? 'text-white' : 'text-neutral-500'
                      }`}
                    >
                      {bySets && summary.walkover && (
                        <span
                          className={`mr-2 align-middle text-xs font-medium ${isWinner ? 'text-secondary-400' : 'text-tertiary-300'}`}
                        >
                          {isWinner ? 'Gana por W.O.' : 'No se presentó'}
                        </span>
                      )}
                      {summary.sets[side]}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {invalidScore && (
        <p className="mt-2 text-xs text-red-300">
          Ese marcador no termina el partido: uno de los dos debe llegar a los sets para ganar.
        </p>
      )}
      {lockedReason && !readOnly && <p className="mt-2 text-xs text-neutral-500">{lockedReason}</p>}
    </li>
  );
}
