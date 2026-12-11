import { useEffect, useRef, useState, type RefObject } from 'react';

// Scroll-linked ("scrubbed") motion for the home page, without libraries. A tall section holds a
// sticky frame; while the page scrolls through it, its progress goes from 0 (its top at the top
// of the screen) to 1 (its bottom at the bottom of the screen). The progress is written into the
// section's `--progress` CSS variable once per frame, so the styles follow the scroll without
// React re-rendering; `onProgress` is for what CSS can't do (a 3D scene, the active item).
// Under reduced motion it does nothing: the sections show their still version.

/** True when the visitor asked for less motion. */
export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useScrollProgress<T extends HTMLElement>(
  onProgress?: (progress: number) => void,
): { ref: RefObject<T | null>; still: boolean } {
  const ref = useRef<T>(null);
  const [still] = useState(prefersReducedMotion);
  // The latest callback, so the effect doesn't restart when the parent re-renders.
  const callback = useRef(onProgress);
  useEffect(() => {
    callback.current = onProgress;
  }, [onProgress]);

  useEffect(() => {
    const element = ref.current;
    if (!element || still) return;
    let frame = 0;
    let last = -1;
    const measure = () => {
      frame = 0;
      const box = element.getBoundingClientRect();
      const distance = box.height - window.innerHeight;
      const progress = distance <= 0 ? 0 : Math.min(1, Math.max(0, -box.top / distance));
      if (progress === last) return;
      last = progress;
      element.style.setProperty('--progress', progress.toFixed(4));
      callback.current?.(progress);
    };
    const schedule = () => {
      if (frame === 0) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [still]);

  return { ref, still };
}
