import type { LiveMatchView } from '../../api/broadcast.ts';

/**
 * The match the overlay editor's preview shows: being played (set point, a card, who serves) or
 * finished (every set's score), so each option of the design can be seen.
 */
export function overlayDemo(finished: boolean): LiveMatchView {
  return {
    id: 'demo',
    order: 1,
    reference: null,
    competition: 'U15 · Masculino',
    phase: 'Semifinal',
    players: [['Juan Pérez'], ['Luis Gómez']],
    delegations: ['ANT', 'VAL'],
    teams: null,
    encounterScore: null,
    rules: { bestOf: 5, gamePoints: 11, winMargin: 2, doubles: false },
    serve: { side: 0, server: 0, receiver: 0 },
    state: finished
      ? {
          sets: [
            [11, 8],
            [9, 11],
            [11, 6],
            [11, 9],
          ],
          points: [0, 0],
          setsWon: [3, 1],
          setOver: null,
          server: null,
          receiver: null,
          finished: true,
          winner: 0,
          walkover: false,
          cards: [[], ['A']],
          started: true,
          serverChoice: false,
        }
      : {
          sets: [
            [11, 8],
            [9, 11],
          ],
          points: [10, 8],
          setsWon: [1, 1],
          setOver: null,
          server: { side: 0, player: 0 },
          receiver: { side: 1, player: 0 },
          finished: false,
          winner: null,
          walkover: false,
          cards: [[], ['A']],
          started: true,
          serverChoice: false,
        },
    timeouts: [null, null],
    lastCard: null,
    setOverAt: null,
    canUndo: false,
  };
}
