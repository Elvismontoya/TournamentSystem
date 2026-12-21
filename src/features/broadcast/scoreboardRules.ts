// What the live scoreboards (the broadcast's panel and the referee's touchpad) say about a match:
// the sides' names, set and match points, the cards and why one can't be given yet (as the
// server rules it).

import type { LiveMatchView, Side } from '../../api/broadcast.ts';
import type { MatchCard } from '../../api/types.ts';
import { LATER_CARDS, PENALTY_POINTS } from './scoreboardActions.ts';

export const SIDES = [0, 1] as const;

export const other = (side: Side): Side => (side === 0 ? 1 : 0);

/** A side as named on the scoreboard: its player, or the pair ("Ana / Eva"). */
export const sideName = (match: LiveMatchView, side: Side) => match.players[side].join(' / ');

/** `side` wins the set being played with its next point. */
export function atSetPoint(match: LiveMatchView, side: Side): boolean {
  const { points } = match.state;
  const next = points[side] + 1;
  return next >= match.rules.gamePoints && next - points[other(side)] >= match.rules.winMargin;
}

/** Sets a side needs to win the match. */
export const setsToWin = (match: LiveMatchView) => Math.ceil(match.rules.bestOf / 2);

/** In the deciding set, the players change ends when one of them reaches this. */
export const ENDS_CHANGE_AT = 5;

/**
 * The players changed ends in the set shown: it is the deciding one (both sides one set from
 * the match) and a side reached 5 points. Also once that set won the match; never with a W.O.
 */
export function endsChanged(match: LiveMatchView): boolean {
  const { state } = match;
  if (state.walkover) return false;
  const before = state.finished ? state.sets.slice(0, -1) : state.sets;
  const points = state.finished ? state.sets.at(-1) : state.points;
  if (!points) return false;
  const won = [0, 0];
  for (const [a, b] of before) won[a > b ? 0 : 1] += 1;
  const last = setsToWin(match) - 1;
  return won[0] === last && won[1] === last && Math.max(...points) >= ENDS_CHANGE_AT;
}

/** «Punto de partido» / «Punto de set» while a set is played (null: neither). */
export function pointCall(match: LiveMatchView): string | null {
  const { state } = match;
  if (!state.started || state.finished || state.setOver !== null) return null;
  const at = SIDES.filter((side) => atSetPoint(match, side));
  if (at.some((side) => state.setsWon[side] + 1 >= setsToWin(match))) return 'Punto de partido';
  return at.length > 0 ? 'Punto de set' : null;
}

export const CARD_LABEL: Record<MatchCard, string> = {
  A: 'Amarilla',
  AR1: 'Amarilla y roja (1 punto al rival)',
  AR2: 'Amarilla y roja (2 puntos al rival)',
  TO: 'Tiempo muerto',
};

/** The card's colours: yellow; yellow and red; the time-out in white. */
export const CARD_TONE: Record<MatchCard, string> = {
  A: 'bg-yellow-400 text-neutral-950',
  AR1: 'bg-linear-to-r from-yellow-400 from-50% to-red-500 to-50% text-neutral-950',
  AR2: 'bg-linear-to-r from-yellow-400 from-50% to-red-500 to-50% text-neutral-950',
  TO: 'bg-white text-neutral-950',
};

/**
 * Why a card can't be given to a side now (null: it can), as the server rules it: one time-out
 * and one yellow; the yellow and reds after the yellow, in order (A → AR1 → AR2) and once each.
 */
export function cardBlocked(
  given: MatchCard[],
  card: MatchCard,
  timeoutUsed: boolean,
): string | null {
  if (card === 'TO') return timeoutUsed ? 'Ya pidió su tiempo muerto' : null;
  if (card === 'A') return given.includes('A') ? 'Ya tiene su amarilla' : null;
  if (!given.includes('A')) return 'Primero va la amarilla (A)';
  if (card === 'AR2' && !given.includes('AR1')) return 'Primero va la AR1';
  return given.includes(card) ? `Ya tiene su ${card}` : null;
}

/**
 * «También se quitan…»: the side's cards that a removed one takes with it, and the penalty
 * points that go back.
 */
export function withIt(cards: MatchCard[], removed: MatchCard, rival: string): string {
  const later = cards
    .slice(cards.lastIndexOf(removed) + 1)
    .filter((card) => LATER_CARDS[removed].includes(card));
  let text = '';
  if (later.length === 1) text = ` También se quita la ${later[0]} que vino después.`;
  if (later.length > 1) {
    text = ` También se quitan la ${later.slice(0, -1).join(', la ')} y la ${String(later.at(-1))} que vinieron después.`;
  }
  const points = [removed, ...later].reduce((sum, card) => sum + PENALTY_POINTS[card], 0);
  if (points === 1) text += ` ${rival} pierde el punto que le dio.`;
  if (points > 1) text += ` ${rival} pierde los ${String(points)} puntos que le dio.`;
  return text;
}

/** The question asked before taking a card off. */
export function removeCardQuestion(match: LiveMatchView, side: Side, card: MatchCard): string {
  const what = card === 'TO' ? 'el tiempo muerto' : `la tarjeta ${card}`;
  return `¿Quitar ${what} de ${sideName(match, side)}?${withIt(
    match.state.cards[side],
    card,
    sideName(match, other(side)),
  )} Desaparece del panel y del overlay.`;
}
