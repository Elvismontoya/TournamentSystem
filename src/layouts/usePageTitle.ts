import { useEffect } from 'react';
import { useMatches } from 'react-router-dom';
import { SITE_NAME } from '../constants/legal.ts';

/** What a route of the router can say about its page (its `handle`). */
export interface RouteHandle {
  /** The page's name, for the browser tab: "Grupos · Tournament System". */
  title?: string;
}

/**
 * The browser tab's title follows the page open (the deepest route with a title): each page has
 * its own, so whoever uses a screen reader, or has many tabs, knows where they are.
 */
export function usePageTitle(): void {
  const matches = useMatches();
  const title = matches
    .map((match) => (match.handle as RouteHandle | undefined)?.title)
    .filter((value): value is string => Boolean(value))
    .at(-1);
  useEffect(() => {
    document.title = title ? `${title} · ${SITE_NAME}` : SITE_NAME;
  }, [title]);
}
