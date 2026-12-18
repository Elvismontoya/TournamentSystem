import { useCallback, useEffect, useRef, useState } from 'react';
import { refereeApi, type BoardView, type SavedResult } from '../../api/broadcast.ts';
import { ApiError } from '../../api/client.ts';
import type { TournamentData } from '../../api/types.ts';
import type { TableAct } from './scoreboardActions.ts';

const messageOf = (error: unknown) =>
  error instanceof ApiError ? error.message : 'Ocurrió un error inesperado.';

/** The link was renewed (or never existed): nothing to do with it any more. */
/** The link no longer works: renewed or taken away (404), or the tournament is over (410). */
const isGone = (error: unknown) =>
  error instanceof ApiError && (error.status === 404 || error.status === 410);

export interface Referee {
  board: BoardView;
  /** The tournament, read only: the table's queue (the next match). */
  data: TournamentData;
  /** Runs a change after the ones before, showing `optimistic` at once. */
  act: TableAct;
  /** The scoreboard as it is on the server (changed from the broadcast's panel). */
  receive: (board: BoardView) => void;
  /** Reads the scoreboard again (its public code changed: the stream needs the new one). */
  reload: () => void;
  refreshTournament: () => void;
  actionError: string | null;
  dismissActionError: () => void;
  /** Whether the last result decided on the scoreboard went to the tournament's match. */
  saved: SavedResult | null;
  dismissSaved: () => void;
}

export type RefereeState =
  | { status: 'loading' }
  | { status: 'gone'; message: string }
  | { status: 'error'; message: string; retry: () => void }
  | { status: 'ready'; referee: Referee };

/** A table's referee page by its link: the scoreboard and the tournament's queue. */
export function useReferee(code: string): RefereeState {
  const [board, setBoard] = useState<BoardView | null>(null);
  const [data, setData] = useState<TournamentData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [gone, setGone] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);

  useEffect(() => {
    let active = true;
    Promise.all([refereeApi.get(code), refereeApi.tournament(code)]).then(
      ([loadedBoard, loadedData]) => {
        if (!active) return;
        setBoard(loadedBoard);
        setData(loadedData);
        setLoadError(null);
      },
      (error: unknown) => {
        if (!active) return;
        if (isGone(error)) setGone(messageOf(error));
        else setLoadError(messageOf(error));
      },
    );
    return () => {
      active = false;
    };
  }, [code, attempt]);

  const act = useCallback<TableAct>(
    async (run, optimistic) => {
      if (optimistic) setBoard((current) => current && optimistic(current));
      pending.current++;
      const task = queue.current.then(run);
      queue.current = task.catch(() => undefined);
      try {
        const answer = await task;
        pending.current--;
        if (pending.current === 0) setBoard(answer);
        setActionError(null);
        if (answer.saved) {
          setSaved(answer.saved);
          // The match's result changed in the tournament: the queue too.
          if (answer.saved.ok) refereeApi.tournament(code).then(setData, () => undefined);
        }
        return true;
      } catch (error) {
        pending.current--;
        if (isGone(error) && messageOf(error).includes('enlace de árbitro')) {
          setGone(messageOf(error));
          return false;
        }
        setActionError(messageOf(error));
        // Back in step with the server (an optimistic change wasn't saved).
        if (pending.current === 0) refereeApi.get(code).then(setBoard, () => undefined);
        return false;
      }
    },
    [code],
  );

  const receive = useCallback((live: BoardView) => {
    if (pending.current > 0) return;
    // The public stream doesn't carry the referee link: kept as it was.
    setBoard((current) => current && { ...live, refereeCode: current.refereeCode });
  }, []);

  const reload = useCallback(() => {
    refereeApi.get(code).then(setBoard, (error: unknown) => {
      if (isGone(error)) setGone(messageOf(error));
    });
  }, [code]);

  const refreshTournament = useCallback(() => {
    refereeApi.tournament(code).then(setData, () => undefined);
  }, [code]);

  const dismissSaved = useCallback(() => {
    setSaved(null);
  }, []);

  if (gone) return { status: 'gone', message: gone };
  if (loadError && (!board || !data)) {
    return {
      status: 'error',
      message: loadError,
      retry: () => {
        setLoadError(null);
        setAttempt((value) => value + 1);
      },
    };
  }
  if (!board || !data) return { status: 'loading' };
  return {
    status: 'ready',
    referee: {
      board,
      data,
      act,
      receive,
      reload,
      refreshTournament,
      actionError,
      dismissActionError: () => {
        setActionError(null);
      },
      saved,
      dismissSaved,
    },
  };
}
