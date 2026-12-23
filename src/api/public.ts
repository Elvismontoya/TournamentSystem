// The public pages (for players and spectators, without a session): the list of every public
// tournament, each tournament's page (its QR goes straight there), and the organizer's side of
// a tournament's link (TournamentSystem-backend's src/services/public.service.ts; keep both in
// sync).
import type { BoardView } from './broadcast.ts';
import { request } from './client.ts';
import type { TournamentData } from './types.ts';

/** The tournament's public link: its code, or null (it isn't public). */
export interface PublicLink {
  code: string | null;
}

/** A public tournament in the list of every public tournament. */
export interface PublicListing {
  code: string;
  name: string;
  sport: string;
  startDate: string | null;
  endDate: string | null;
  location: string;
  modalities: string[];
  /** Its categories, each once, in order. */
  categories: string[];
  registered: number;
  finished: boolean;
  /** Tables with a match on air. */
  onAir: number;
}

/** The tournament as the public page gets it: everything but what only the organizer sees. */
export type PublicTournament = Omit<TournamentData, 'ownerId' | 'id'>;

const linkPath = (slug: string) => `/torneos/${encodeURIComponent(slug)}/publico`;
const pagePath = (code: string) => `/publico/${encodeURIComponent(code)}`;

export const publicApi = {
  /** The organizer: the link, a new one (the old QR stops working), or none (not public). */
  link: (slug: string) => request<PublicLink>('GET', linkPath(slug)),
  renewLink: (slug: string) => request<PublicLink>('POST', linkPath(slug)),
  removeLink: (slug: string) => request<PublicLink>('DELETE', linkPath(slug)),

  /** Every public tournament, the newest first. */
  tournaments: () => request<PublicListing[]>('GET', '/publico'),
  /** A tournament's page: the tournament, and its tables' live scoreboards. */
  tournament: (code: string) => request<PublicTournament>('GET', pagePath(code)),
  boards: (code: string) => request<BoardView[]>('GET', `${pagePath(code)}/mesas`),
};

/** Where the public list of tournaments is. */
export const PUBLIC_HOME = '/resultados';

/** A tournament's public page (to share, and in its QR). */
export const publicPath = (code: string) => `${PUBLIC_HOME}/${encodeURIComponent(code)}`;
export const publicUrl = (code: string) => `${window.location.origin}${publicPath(code)}`;
