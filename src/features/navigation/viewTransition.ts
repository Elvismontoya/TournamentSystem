import { flushSync } from 'react-dom';

/*
 * A state change shown with the View Transitions API: the browser takes a picture of the page,
 * React applies the change at once (flushSync, so the new page is ready when the browser asks
 * for it), and the elements with a view-transition-name move from their old place to the new
 * one. Without the API, or under reduced motion, the change just happens.
 */

/** View transitions can run (the browser has them and motion isn't reduced). */
export function viewTransitionsOn(): boolean {
  return (
    'startViewTransition' in document &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Applies `update` inside a view transition when they can run, or directly. Resolves once the
 * transition is over (or at once, without one).
 */
export function withViewTransition(update: () => void): Promise<void> {
  if (!viewTransitionsOn()) {
    update();
    return Promise.resolve();
  }
  const transition = document.startViewTransition(() => {
    flushSync(update);
  });
  // A transition skipped (another one started) still applied the change.
  return transition.finished.catch(() => undefined);
}

/** A view-transition-name for an id: only letters, digits, "-" and "_". */
export function transitionName(prefix: string, id: string): string {
  return `${prefix}-${id.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
}
