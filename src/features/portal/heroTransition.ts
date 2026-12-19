import type { MouseEvent } from 'react';

/*
 * The element tapped grows into the page it opens (a view transition: the links that use this
 * pass `viewTransition` too). The page's header carries the same name, so the browser moves and
 * stretches the one into the other (index.css, portal-hero).
 */

/** The name a match's row and its page's header share. */
export const MATCH_HERO = 'match-hero';

/**
 * A click handler that gives the element clicked the name `name`, at the moment it is clicked:
 * the list it is in may show the same match twice, and two elements with one name would cancel
 * the transition. A click that opens a new tab doesn't take it.
 */
export function growInto(name: string) {
  return (event: MouseEvent<HTMLElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    event.currentTarget.style.setProperty('view-transition-name', name);
    event.currentTarget.style.setProperty('view-transition-class', 'portal-hero');
  };
}
