import { useEffect, useRef, useState } from 'react';
import type { LiveMatchView } from '../../api/broadcast.ts';

/** The break between sets: then the next set starts by itself (1 minute 10). */
export const SET_BREAK_SECONDS = 70;

/** Seconds as «1:10». */
export const clock = (seconds: number): string =>
  `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, '0')}`;

/**
 * A won set waits on the scoreboard for «Siguiente set» (or «Terminar partido»); if nobody
 * presses it, it is done by itself when the break is over (`start`): the next set starts, or the
 * match ends. The seconds left of the break, or null when there is none.
 */
export function useSetBreak(match: LiveMatchView, start: () => void): number | null {
  const { state } = match;
  const waits = state.setOver !== null && !state.finished && match.setOverAt !== null;
  const wonAt = waits && match.setOverAt ? Date.parse(match.setOverAt) : Number.NaN;
  const end = Number.isNaN(wonAt) ? 0 : wonAt + SET_BREAK_SECONDS * 1000;

  const [now, setNow] = useState(() => Date.now());
  // The latest `start` (it changes with each render), and the break already ended (once).
  const startRef = useRef(start);
  const doneRef = useRef(0);
  useEffect(() => {
    startRef.current = start;
  });
  useEffect(() => {
    if (end === 0) return;
    const id = setInterval(() => {
      const at = Date.now();
      setNow(at);
      if (at >= end && doneRef.current !== end) {
        doneRef.current = end;
        clearInterval(id);
        startRef.current();
      }
    }, 250);
    return () => {
      clearInterval(id);
    };
  }, [end]);

  if (end === 0) return null;
  return Math.max(0, Math.min(SET_BREAK_SECONDS, Math.ceil((end - now) / 1000)));
}
