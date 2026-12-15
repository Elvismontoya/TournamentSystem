import { useEffect, useState } from 'react';
import type { BoardView } from '../../api/broadcast.ts';
import { apiUrl } from '../../api/client.ts';

export type LiveBoardState =
  /** Waiting for the first scoreboard. */
  | { status: 'connecting'; board: null }
  /** The scoreboard as it is; `online` false while reconnecting (the last one stays shown). */
  | { status: 'live'; board: BoardView; online: boolean }
  /** The code doesn't exist (renewed, or mistyped). */
  | { status: 'gone'; board: null };

/** Waiting before opening the stream again once the browser gave up on it. */
const RETRY_MS = 5000;

/**
 * A table's live scoreboard by its public code, as it changes (Server-Sent Events from
 * /api/vivo/:code/eventos): the whole scoreboard on connecting, then after every change. The
 * browser reconnects by itself; if it gives up, it is opened again a moment later. No code
 * (null): nothing is opened.
 */
export function useLiveBoard(code: string | null): LiveBoardState {
  const [state, setState] = useState<LiveBoardState>({ status: 'connecting', board: null });

  useEffect(() => {
    if (code === null) return;
    let source: EventSource | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    const open = () => {
      source = new EventSource(apiUrl(`/vivo/${encodeURIComponent(code)}/eventos`));
      source.onmessage = (event: MessageEvent<string>) => {
        const board = JSON.parse(event.data) as BoardView | null;
        setState(board ? { status: 'live', board, online: true } : { status: 'gone', board: null });
      };
      source.onerror = () => {
        setState((current) =>
          current.status === 'live' ? { ...current, online: false } : current,
        );
        if (source?.readyState === EventSource.CLOSED && !stopped) {
          source.close();
          retry = setTimeout(open, RETRY_MS);
        }
      };
    };
    open();
    return () => {
      stopped = true;
      clearTimeout(retry);
      source?.close();
    };
  }, [code]);

  return state;
}
