// Where each thing of a tournament's public page lives: a table, a match, a group, a bracket's
// match. Groups and bracket matches open their tab on them (`?g=`, `?m=`), with the competition.
import type { To } from 'react-router-dom';
import { publicPath } from '../../api/public.ts';
import type { PortalMatch } from './matches.ts';

/** A table's own page: its scoreboard point by point and its matches. */
export const tablePath = (code: string, table: number) =>
  `${publicPath(code)}/mesa/${String(table)}`;

/** A match's own page, by its key ("U15 · Femenino|g|0|3"). */
export const matchPath = (code: string, key: string) =>
  `${publicPath(code)}/partido/${encodeURIComponent(key)}`;

/** A table's video on YouTube. */
export const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;

/** A player's page. */
export const playerPath = (code: string, playerId: string) =>
  `${publicPath(code)}/jugador/${encodeURIComponent(playerId)}`;

const tab = (code: string, name: string, params: Record<string, string>): To => ({
  pathname: `${publicPath(code)}/${name}`,
  search: `?${new URLSearchParams(params).toString()}`,
});

/** Grupos, on a competition's group (scrolled to, its matches open). */
export const groupLink = (code: string, competition: string, groupIndex: number): To =>
  tab(code, 'grupos', { c: competition, g: String(groupIndex) });

/** Llaves, on a competition's match (its round shown, the match marked). */
export const bracketLink = (code: string, competition: string, matchKey: string): To =>
  tab(code, 'llaves', { c: competition, m: matchKey });

/** The tab that shows a match: its group, or its place in the bracket. */
export const stageLink = (code: string, match: PortalMatch): To =>
  match.groupIndex === null
    ? bracketLink(code, match.competition.name, match.key)
    : groupLink(code, match.competition.name, match.groupIndex);

/**
 * Scrolls to the element marked `data-spot` with this value that is on screen (a bracket's match
 * can be drawn twice: in the columns and in a phone's round), smoothly unless motion is reduced.
 */
export function scrollToSpot(spot: string) {
  const found = [...document.querySelectorAll<HTMLElement>('[data-spot]')].find(
    (element) => element.dataset.spot === spot && element.offsetParent !== null,
  );
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  found?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
}
