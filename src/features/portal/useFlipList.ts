import { useLayoutEffect, useRef } from 'react';

/** Coming in: fast then settling. Moving on screen: speeding up and slowing down. */
const EASE_IN = 'cubic-bezier(0.23, 1, 0.32, 1)';
const EASE_MOVE = 'cubic-bezier(0.65, 0, 0.35, 1)';

interface Place {
  x: number;
  y: number;
}

/** Where each item (a child with `data-flip`) sits in the list, by its key. */
function placesOf(list: HTMLElement) {
  const places = new Map<string, Place>();
  for (const item of list.children) {
    if (item instanceof HTMLElement && item.dataset.flip !== undefined) {
      places.set(item.dataset.flip, { x: item.offsetLeft, y: item.offsetTop });
    }
  }
  return places;
}

/** How far an item is drawn from its place right now (an animation half done). */
function drift(item: HTMLElement): Place {
  const matrix = new DOMMatrixReadOnly(getComputedStyle(item).transform);
  return { x: matrix.m41, y: matrix.m42 };
}

/**
 * A list whose items glide to their new place when `order` changes (a table started or ended,
 * so the cards sort again) and fade in when they are new, instead of jumping (FLIP). Its items
 * carry `data-flip` (their key) and the list must be `relative` (where their places are
 * measured from). An item caught moving starts again from where it is. Nothing moves when the
 * page opens, nor under reduced motion.
 */
export function useFlipList<T extends HTMLElement>(order: string) {
  const list = useRef<T>(null);
  const places = useRef<Map<string, Place> | null>(null);

  useLayoutEffect(() => {
    const element = list.current;
    if (!element) {
      // Not shown (no table playing): when it shows again, it just appears.
      places.current = null;
      return;
    }
    const before = places.current;
    const items = [...element.children].filter(
      (item): item is HTMLElement => item instanceof HTMLElement,
    );
    // Where each one is seen now, before stopping what it was doing.
    const seen = new Map(items.map((item) => [item, drift(item)]));
    for (const item of items) for (const animation of item.getAnimations()) animation.cancel();
    const after = placesOf(element);
    places.current = after;
    if (!before || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    for (const item of items) {
      const key = item.dataset.flip ?? '';
      const from = before.get(key);
      const to = after.get(key);
      if (!to) continue;
      if (!from) {
        item.animate(
          [
            { opacity: 0, transform: 'scale(0.96)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 280, easing: EASE_IN },
        );
        continue;
      }
      const now = seen.get(item) ?? { x: 0, y: 0 };
      const dx = from.x + now.x - to.x;
      const dy = from.y + now.y - to.y;
      if (dx === 0 && dy === 0) continue;
      item.animate(
        [{ transform: `translate(${String(dx)}px, ${String(dy)}px)` }, { transform: 'none' }],
        {
          duration: 420,
          easing: EASE_MOVE,
        },
      );
    }
  }, [order]);

  // Keep the places current as cards grow or the page narrows, so the next move starts right.
  useLayoutEffect(() => {
    const element = list.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      places.current = placesOf(element);
    });
    observer.observe(element);
    for (const item of element.children) observer.observe(item);
    return () => {
      observer.disconnect();
    };
  }, [order]);

  return list;
}
