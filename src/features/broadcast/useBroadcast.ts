import { useCallback, useEffect, useRef, useState } from 'react';
import {
  broadcastApi,
  type BoardView,
  type BroadcastView,
  type SavedResult,
} from '../../api/broadcast.ts';
import { ApiError } from '../../api/client.ts';
import type { TournamentData } from '../../api/types.ts';
import type { OverlayDesign } from '../live/overlayDesign.ts';

const messageOf = (error: unknown) =>
  error instanceof ApiError ? error.message : 'Ocurrió un error inesperado.';

export interface Broadcast {
  view: BroadcastView;
  /** The tournament, read only: its matches by table and time (the queues). */
  data: TournamentData;
  boardOf: (table: number) => BoardView | null;
  /**
   * Runs a change on a table's scoreboard after the ones before (in order), showing `optimistic`
   * at once; the server's scoreboard is shown once nothing is pending. A failure goes to
   * `actionError` (and the scoreboards are read again).
   */
  act: (
    table: number,
    run: () => Promise<BoardView>,
    optimistic?: (board: BoardView) => BoardView,
  ) => Promise<boolean>;
  /**
   * A table's scoreboard as it is on the server (changed from another device: the table's
   * referee): shown if nothing of this page is pending.
   */
  receive: (board: BoardView) => void;
  actionError: string | null;
  dismissActionError: () => void;
  /** Whether the last result decided on a scoreboard went to the tournament's match. */
  saved: SavedResult | null;
  dismissSaved: () => void;
  /** Reads the tournament again (a new program, results entered: the queues change). */
  refreshTournament: () => Promise<void>;
  /** A new referee link for every table (the old ones stop working). False if it failed. */
  renewAllRefereeLinks: () => Promise<boolean>;
  /**
   * Stops broadcasting a table (after the changes pending on it): its scoreboard goes, with its
   * matches and links. False if it failed (the reason in `actionError`).
   */
  stopTable: (table: number) => Promise<boolean>;
  /** Saves the overlay's design (every table). False if it failed (the reason in `actionError`). */
  saveOverlay: (design: OverlayDesign) => Promise<boolean>;
}

export type BroadcastState =
  | { status: 'loading' }
  | { status: 'error'; message: string; retry: () => void }
  | { status: 'ready'; broadcast: Broadcast };

/**
 * A table's scoreboard put in the view (in table order). An answer without «Terminados» (a
 * point, a card…: the list didn't change) keeps the one known.
 */
function withBoard(view: BroadcastView, board: BoardView): BroadcastView {
  const known = view.boards.find((entry) => entry.table === board.table);
  const others = view.boards.filter((entry) => entry.table !== board.table);
  const next =
    board.played === undefined && known?.played ? { ...board, played: known.played } : board;
  return { ...view, boards: [...others, next].sort((a, b) => a.table - b.table) };
}

const onAirId = (board: BoardView | undefined) => board?.current?.id ?? null;

/** The tournament's broadcast: every table's scoreboard and the tournament's matches. */
export function useBroadcast(slug: string): BroadcastState {
  const [view, setView] = useState<BroadcastView | null>(null);
  const [data, setData] = useState<TournamentData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);
  // The view as last shown, for `receive` to tell when the match on air changed elsewhere.
  const shown = useRef<BroadcastView | null>(null);
  useEffect(() => {
    shown.current = view;
  }, [view]);

  useEffect(() => {
    let active = true;
    Promise.all([broadcastApi.get(slug), broadcastApi.tournament(slug)]).then(
      ([loadedView, loadedData]) => {
        if (!active) return;
        setView(loadedView);
        setData(loadedData);
        setLoadError(null);
      },
      (error: unknown) => {
        if (active) setLoadError(messageOf(error));
      },
    );
    return () => {
      active = false;
    };
  }, [slug, attempt]);

  const act = useCallback<Broadcast['act']>(
    async (table, run, optimistic) => {
      if (optimistic) {
        setView((current) => {
          const board = current?.boards.find((entry) => entry.table === table);
          return current && board ? withBoard(current, optimistic(board)) : current;
        });
      }
      pending.current++;
      const task = queue.current.then(run);
      queue.current = task.catch(() => undefined);
      try {
        const board = await task;
        pending.current--;
        if (pending.current === 0) setView((current) => current && withBoard(current, board));
        setActionError(null);
        if (board.saved) {
          setSaved(board.saved);
          // The match's result changed in the tournament: its queues and results too.
          if (board.saved.ok) broadcastApi.tournament(slug).then(setData, () => undefined);
        }
        return true;
      } catch (error) {
        pending.current--;
        setActionError(messageOf(error));
        // Back in step with the server (an optimistic change wasn't saved).
        if (pending.current === 0) broadcastApi.get(slug).then(setView, () => undefined);
        return false;
      }
    },
    [slug],
  );

  const receive = useCallback(
    (board: BoardView) => {
      if (pending.current > 0) return;
      const before = shown.current?.boards.find((entry) => entry.table === board.table);
      setView((current) => {
        const known = current?.boards.find((entry) => entry.table === board.table);
        // The public stream doesn't carry the referee link: kept as it was.
        return current && known
          ? withBoard(current, { ...board, refereeCode: known.refereeCode })
          : current;
      });
      // Another match on air (the referee loaded the next one): «Terminados» changed too, and
      // the public stream doesn't bring it.
      if (before && onAirId(before) !== onAirId(board)) {
        broadcastApi.get(slug).then(setView, () => undefined);
      }
    },
    [slug],
  );

  const refreshTournament = useCallback(async () => {
    try {
      setData(await broadcastApi.tournament(slug));
    } catch (error) {
      setActionError(messageOf(error));
    }
  }, [slug]);

  const dismissSaved = useCallback(() => {
    setSaved(null);
  }, []);

  const renewAllRefereeLinks = useCallback(async () => {
    try {
      setView(await broadcastApi.renewAllRefereeCodes(slug));
      setActionError(null);
      return true;
    } catch (error) {
      setActionError(messageOf(error));
      return false;
    }
  }, [slug]);

  const stopTable = useCallback(
    async (table: number) => {
      pending.current++;
      const task = queue.current.then(() => broadcastApi.closeBoard(slug, table));
      queue.current = task.catch(() => undefined);
      try {
        await task;
        pending.current--;
        setView(
          (current) =>
            current && {
              ...current,
              boards: current.boards.filter((board) => board.table !== table),
            },
        );
        setActionError(null);
        return true;
      } catch (error) {
        pending.current--;
        setActionError(messageOf(error));
        if (pending.current === 0) broadcastApi.get(slug).then(setView, () => undefined);
        return false;
      }
    },
    [slug],
  );

  const saveOverlay = useCallback(
    async (design: OverlayDesign) => {
      try {
        const saved = await broadcastApi.setOverlay(slug, design);
        setView((current) => current && { ...current, overlay: saved });
        setActionError(null);
        return true;
      } catch (error) {
        setActionError(messageOf(error));
        return false;
      }
    },
    [slug],
  );

  if (loadError && (!view || !data)) {
    return {
      status: 'error',
      message: loadError,
      retry: () => {
        setLoadError(null);
        setAttempt((value) => value + 1);
      },
    };
  }
  if (!view || !data) return { status: 'loading' };
  return {
    status: 'ready',
    broadcast: {
      view,
      data,
      boardOf: (table) => view.boards.find((board) => board.table === table) ?? null,
      act,
      receive,
      actionError,
      dismissActionError: () => {
        setActionError(null);
      },
      refreshTournament,
      saved,
      dismissSaved,
      renewAllRefereeLinks,
      stopTable,
      saveOverlay,
    },
  };
}
