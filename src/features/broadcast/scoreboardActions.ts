// The referee's panel actions on a table's scoreboard, shared by the broadcast's workspace and
// the table's referee page: each one calls the server and, for points and sets, shows the
// change at once (the server's answer follows).

import type {
  BoardView,
  LiveEvent,
  LiveMatchNames,
  LiveMatchView,
  LiveServe,
  Side,
} from '../../api/broadcast.ts';
import type { MatchCard } from '../../api/types.ts';
import type { ScoreboardActions } from './LiveScoreboard.tsx';

/** The side that won a set with this score, or null. */
export function setWinner(points: [number, number], match: LiveMatchView): Side | null {
  const { gamePoints, winMargin } = match.rules;
  for (const side of [0, 1] as const) {
    const lead = points[side] - points[side === 0 ? 1 : 0];
    if (points[side] >= gamePoints && lead >= winMargin) return side;
  }
  return null;
}

/** The finished set counts for `won`: its score to the list, the next one at 0-0. */
function closeSet(match: LiveMatchView, won: Side): LiveMatchView {
  const { state, rules } = match;
  const setsWon: [number, number] = [...state.setsWon];
  setsWon[won] += 1;
  const finished = setsWon[won] >= Math.ceil(rules.bestOf / 2);
  return {
    ...match,
    state: {
      ...state,
      sets: [...state.sets, state.points],
      points: [0, 0],
      setsWon,
      setOver: null,
      finished,
      winner: finished ? won : null,
      // Who serves the next set comes with the server's answer.
      server: null,
      receiver: null,
    },
  };
}

/** The ended match is played again: its last set back on the scoreboard as it ended. */
function reopen(match: LiveMatchView): LiveMatchView {
  const { state } = match;
  const setsWon: [number, number] = [...state.setsWon];
  if (state.winner !== null) setsWon[state.winner] -= 1;
  return {
    ...match,
    state: {
      ...state,
      sets: state.sets.slice(0, -1),
      points: state.sets.at(-1) ?? [0, 0],
      setsWon,
      finished: false,
      winner: null,
    },
  };
}

/**
 * The set's score on the scoreboard at once: a won set stays as it ended until «Siguiente set»
 * or «Terminar partido»; a correction of an ended match plays its last set again. Who serves
 * comes with the server's answer.
 */
function withPoints(board: BoardView, points: [number, number]): BoardView {
  const current = board.current;
  if (!current || current.state.walkover) return board;
  const match = current.state.finished ? reopen(current) : current;
  const won = setWinner(points, match);
  const keepServe = won === null && !current.state.finished;
  return {
    ...board,
    current: {
      ...match,
      state: {
        ...match.state,
        points,
        setOver: won,
        server: keepServe ? match.state.server : null,
        receiver: keepServe ? match.state.receiver : null,
      },
    },
  };
}

/** A point for `side` (not while a finished set waits, nor once the match ended). */
function withPoint(board: BoardView, side: Side): BoardView {
  const match = board.current;
  if (!match || match.state.finished || match.state.setOver !== null) return board;
  const points: [number, number] = [...match.state.points];
  points[side] += 1;
  return withPoints(board, points);
}

/** «Siguiente set» / «Terminar partido»: the finished set counts (and may end the match). */
function withNextSet(board: BoardView): BoardView {
  const match = board.current;
  if (!match || match.state.setOver === null) return board;
  return { ...board, current: closeSet(match, match.state.setOver) };
}

/** The names at once. */
function withNames(board: BoardView, names: LiveMatchNames): BoardView {
  return board.current ? { ...board, current: { ...board.current, ...names } } : board;
}

/** Points a card gives the other side (the server adds them): the yellow and reds. */
export const PENALTY_POINTS: Record<MatchCard, number> = { A: 0, AR1: 1, AR2: 2, TO: 0 };

/** The cards that go with one taken away: an A's AR1 and AR2, an AR1's AR2 (given after it). */
export const LATER_CARDS: Record<MatchCard, MatchCard[]> = {
  A: ['AR1', 'AR2'],
  AR1: ['AR2'],
  AR2: [],
  TO: [],
};

/** A side's card taken away at once (its last one of that kind, and the ones given after with it). */
function withoutCard(board: BoardView, side: Side, card: MatchCard): BoardView {
  const match = board.current;
  if (!match) return board;
  const given = match.state.cards[side];
  const at = given.lastIndexOf(card);
  if (at < 0) return board;
  const kept = given.filter(
    (other, index) => index < at || (index > at && !LATER_CARDS[card].includes(other)),
  );
  const cards: [MatchCard[], MatchCard[]] = [...match.state.cards];
  cards[side] = kept;
  const timeouts: [string | null, string | null] = [...match.timeouts];
  if (card === 'TO') timeouts[side] = null;
  return { ...board, current: { ...match, timeouts, state: { ...match.state, cards } } };
}

/** The server calls on one table's match on air (by the broadcast's session, or the referee's link). */
export interface TableCalls {
  addEvent: (event: LiveEvent) => Promise<BoardView>;
  setServe: (serve: LiveServe) => Promise<BoardView>;
  /** `auto`: started by itself after the break between sets. */
  nextSet: (auto?: boolean) => Promise<BoardView>;
  /** A card given by mistake taken away. */
  removeCard: (side: Side, card: MatchCard) => Promise<BoardView>;
  rename: (names: LiveMatchNames) => Promise<BoardView>;
  /** Only the broadcast's team takes a match off the table. */
  removeMatch?: () => Promise<BoardView>;
}

/** Runs a call after the ones before, showing `optimistic` at once. */
export type TableAct = (
  run: () => Promise<BoardView>,
  optimistic?: (board: BoardView) => BoardView,
) => Promise<boolean>;

export function scoreboardActions(calls: TableCalls, act: TableAct): ScoreboardActions {
  const { removeMatch } = calls;
  return {
    point: (side) => {
      void act(
        () => calls.addEvent({ type: 'point', side }),
        (board) => withPoint(board, side),
      );
    },
    serve: (serve) => {
      void act(() => calls.setServe(serve));
    },
    server: (player) => {
      void act(() => calls.addEvent({ type: 'server', player }));
    },
    card: (side, card) => {
      void act(() => calls.addEvent({ type: 'card', side, card }));
    },
    removeCard: (side, card) => {
      void act(
        () => calls.removeCard(side, card),
        (board) => withoutCard(board, side, card),
      );
    },
    adjust: (points) => {
      void act(
        () => calls.addEvent({ type: 'adjust', points }),
        (board) => withPoints(board, points),
      );
    },
    rename: (names) => {
      void act(
        () => calls.rename(names),
        (board) => withNames(board, names),
      );
    },
    nextSet: () => {
      void act(() => calls.nextSet(), withNextSet);
    },
    autoNextSet: () => {
      void act(() => calls.nextSet(true), withNextSet);
    },
    editSet: (set, points) => {
      void act(() => calls.addEvent({ type: 'setScore', set, points }));
    },
    walkover: (side) => {
      void act(() => calls.addEvent({ type: 'walkover', side }));
    },
    remove: removeMatch
      ? () => {
          void act(removeMatch);
        }
      : undefined,
  };
}
