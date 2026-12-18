import { useState } from 'react';

/**
 * How many times `value` changed since the component appeared (0 at first): a key that replays
 * an animation on each change, and none when the page opens.
 */
export function useChangeCount(value: unknown): number {
  const [last, setLast] = useState(value);
  const [count, setCount] = useState(0);
  if (!Object.is(last, value)) {
    setLast(value);
    setCount((current) => current + 1);
  }
  return count;
}

/** Like useChangeCount, but only the times `value` went up (an undone point doesn't count). */
export function useRiseCount(value: number): number {
  const [last, setLast] = useState(value);
  const [count, setCount] = useState(0);
  if (last !== value) {
    setLast(value);
    if (value > last) setCount((current) => current + 1);
  }
  return count;
}
