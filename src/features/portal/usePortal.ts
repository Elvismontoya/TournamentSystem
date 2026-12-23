import { useCallback, useEffect, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import type { BoardView } from '../../api/broadcast.ts';
import { ApiError } from '../../api/client.ts';
import { publicApi, type PublicTournament } from '../../api/public.ts';
import type { CategoryView } from '../../api/types.ts';
import { matchKeyOf } from './format.ts';
import { cachedTournament, keepTournament } from './portalCache.ts';

/** A tournament's public page: what every tab of it reads. */
export interface Portal {
  code: string;
  data: PublicTournament;
  /** The tables' live scoreboards (each card follows its own by its stream). */
  boards: BoardView[];
  /** The competitions with anyone registered (every one while none has). */
  competitions: CategoryView[];
  /** The table each match being played is on, by its key ("U15 · Femenino|g|0|3"). */
  liveTables: Map<string, number>;
  /** When it was last read. */
  updatedAt: Date;
}

export type PortalState =
  | { status: 'loading' }
  /** The link was renewed or taken away (or mistyped). */
  | { status: 'gone'; message: string }
  | { status: 'error'; message: string; retry: () => void }
  | { status: 'ready'; portal: Portal };

/** The tournament and its tables are read again this often (and when the page is back). */
const REFRESH_MS = 30_000;

/** The tables playing a match now, by the match's key. */
function liveTablesOf(boards: BoardView[]): Map<string, number> {
  const tables = new Map<string, number>();
  for (const board of boards) {
    const current = board.current;
    if (current?.reference && !current.state.finished) {
      tables.set(matchKeyOf(current.reference), board.table);
    }
  }
  return tables;
}

/**
 * A tournament's public page by its code: the tournament and its tables' scoreboards, read
 * again every 30 seconds and whenever the page comes back to the front (a phone unlocked). A
 * tournament already seen while the page is open shows at once, as last read, and is read again.
 */
export function usePortalData(code: string): PortalState {
  const [data, setData] = useState<PublicTournament | null>(
    () => cachedTournament(code)?.data ?? null,
  );
  const [boards, setBoards] = useState<BoardView[]>(() => cachedTournament(code)?.boards ?? []);
  const [updatedAt, setUpdatedAt] = useState(() => new Date());
  const [failure, setFailure] = useState<{ gone: boolean; message: string } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const load = () => {
      Promise.all([publicApi.tournament(code), publicApi.boards(code)]).then(
        ([tournament, tables]) => {
          if (!active) return;
          keepTournament(code, tournament, tables);
          setData(tournament);
          setBoards(tables);
          setUpdatedAt(new Date());
          setFailure(null);
        },
        (error: unknown) => {
          if (!active) return;
          setFailure({
            gone: error instanceof ApiError && error.status === 404,
            message: error instanceof ApiError ? error.message : 'No se pudo cargar el torneo.',
          });
        },
      );
    };
    load();
    const timer = setInterval(load, REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [code, attempt]);

  const retry = useCallback(() => {
    setFailure(null);
    setAttempt((value) => value + 1);
  }, []);

  if (failure?.gone) return { status: 'gone', message: failure.message };
  if (!data) {
    return failure ? { status: 'error', message: failure.message, retry } : { status: 'loading' };
  }
  const withPlayers = data.categories.filter((competition) => competition.registered > 0);
  return {
    status: 'ready',
    portal: {
      code,
      data,
      boards,
      competitions: withPlayers.length > 0 ? withPlayers : data.categories,
      liveTables: liveTablesOf(boards),
      updatedAt,
    },
  };
}

/** The page's data, in any of its tabs. */
export const usePortal = () => useOutletContext<Portal>();

/**
 * The competition shown in Grupos and Llaves, among those the tab has (`offered`: Grupos leaves
 * out the ones without groups, Llaves the ones without a bracket): the one in the address
 * (`?c=`, kept when moving between tabs), else one of the same category, else the first one.
 * Choosing another one drops the group or match opened (`?g=`, `?m=`).
 */
export function useCompetition(
  portal: Portal,
  offered: (competition: CategoryView) => boolean = () => true,
): {
  competition: CategoryView | null;
  /** The competitions the tab has. */
  competitions: CategoryView[];
  choose: (name: string) => void;
} {
  const [params, setParams] = useSearchParams();
  const wanted = params.get('c');
  const competitions = portal.competitions.filter(offered);
  const asked = portal.competitions.find((entry) => entry.name === wanted);
  const competition =
    competitions.find((entry) => entry === asked) ??
    competitions.find((entry) => entry.category === asked?.category) ??
    competitions.at(0) ??
    null;
  const choose = (name: string) => {
    const next = new URLSearchParams(params);
    next.set('c', name);
    // The group or match opened belongs to the competition left.
    next.delete('g');
    next.delete('m');
    setParams(next, { replace: true, preventScrollReset: true });
  };
  return { competition, competitions, choose };
}
