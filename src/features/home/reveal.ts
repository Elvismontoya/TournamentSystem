import { useEffect, useState, type CSSProperties } from 'react';

// The home page's entrance animations. A block marked `reveal` gets `seen` the first time it
// comes into view; index.css turns that into the motion: the block itself (a `reveal-*`
// variant) and the pieces inside it (`reveal-child`, `mask`, `reveal-wipe`…), each waiting
// `--after` plus `--i` steps of 90ms, so the pieces of a section come in one after another.
// Under reduced motion index.css shows everything at once.

/**
 * True once the element has come into view (it stays true). Returns a callback ref, so it fits
 * any element (a div, a list item…).
 */
export function useSeen(threshold = 0.15): [(element: Element | null) => void, boolean] {
  const [element, setElement] = useState<Element | null>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!element || seen) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setSeen(true);
      },
      { threshold },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [element, seen, threshold]);
  return [setElement, seen];
}

/**
 * The timing of an entrance: `after` (ms) the block waits once in view, `i` the step of a
 * piece inside it (each step 90ms later).
 */
export function revealTiming({ after, i }: { after?: number; i?: number }): CSSProperties {
  const style: Record<string, string> = {};
  if (after !== undefined) style['--after'] = `${String(after)}ms`;
  if (i !== undefined) style['--i'] = String(i);
  return style;
}
