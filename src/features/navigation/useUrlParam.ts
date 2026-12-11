import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { STATE_FILTERS, type StateFilter } from '../matches/matchState.ts';

/**
 * A page's filter kept in the URL (`?buscar=ana&estado=pendiente`): it survives a reload and
 * goes along when the link is shared. Changing it replaces the history entry (no step back
 * per keystroke); empty or null takes it out of the URL.
 */
export function useUrlParam(key: string): [string | null, (value: string | null) => void] {
  const [params, setParams] = useSearchParams();
  const set = useCallback(
    (value: string | null) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (value === null || value === '') next.delete(key);
          else next.set(key, value);
          return next;
        },
        { replace: true, preventScrollReset: true },
      );
    },
    [key, setParams],
  );
  return [params.get(key), set];
}

/** The search box's text, in `?buscar=`. */
export function useUrlQuery(): [string, (value: string) => void] {
  const [value, set] = useUrlParam('buscar');
  return [value ?? '', set];
}

/** The matches' state filter (Todos, Pendientes…), in `?estado=` (Todos: not in the URL). */
export function useUrlStateFilter(): [StateFilter, (value: StateFilter) => void] {
  const [value, set] = useUrlParam('estado');
  const state = STATE_FILTERS.find(([option]) => option === value)?.[0] ?? 'todos';
  const change = useCallback(
    (next: StateFilter) => {
      set(next === 'todos' ? null : next);
    },
    [set],
  );
  return [state, change];
}
