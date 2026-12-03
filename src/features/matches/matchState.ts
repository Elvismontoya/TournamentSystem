import type { MatchSummary } from '../../api/types.ts';

export type MatchState = 'pendiente' | 'en_juego' | 'terminado';
export type StateFilter = 'todos' | MatchState;

/** A match's state, as its card shows it (a W.O. is over). */
export function stateOf({ summary }: { summary: MatchSummary }): MatchState {
  if (summary.finished || summary.walkover) return 'terminado';
  return summary.started ? 'en_juego' : 'pendiente';
}

export const STATE_FILTERS: [StateFilter, string][] = [
  ['todos', 'Todos'],
  ['pendiente', 'Pendientes'],
  ['en_juego', 'En juego'],
  ['terminado', 'Terminados'],
];

/** How many matches are in each state ("todos": all of them). */
export function countStates(matches: { summary: MatchSummary }[]): Record<StateFilter, number> {
  const counts = { todos: 0, pendiente: 0, en_juego: 0, terminado: 0 };
  for (const match of matches) {
    counts.todos++;
    counts[stateOf(match)]++;
  }
  return counts;
}
