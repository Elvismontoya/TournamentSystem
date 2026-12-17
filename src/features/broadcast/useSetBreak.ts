import { useEffect, useRef, useState } from 'react';
import type { LiveMatchView } from '../../api/broadcast.ts';
import { setsToWin } from './scoreboardRules.ts';

/** The break between sets: then the next set starts by itself (1 minute 10). */
export const SET_BREAK_SECONDS = 70;

/** Seconds as «1:10». */
export const clock = (seconds: number): string =>
  `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, '0')}`;

/**
 * A won set waits on the scoreboard for «Siguiente set»; if nobody presses it, the next set
 * starts by itself when the break is over (`start`). Not the set that wins the match: the
 * match is ended by hand. The seconds left of the break, or null when there is none.
 */
export function useSetBreak(match: LiveMatchView, start: () => void): number | null {
  const { state } = match;
  const waits =
    state.setOver !== null &&
    !state.finished &&
    state.setsWon[state.setOver] + 1 < setsToWin(match) &&
    match.setOverAt !== null;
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
