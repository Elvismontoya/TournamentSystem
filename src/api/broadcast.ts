// Transmisión: the live scoreboards of the streamed tables (TournamentSystem-backend's
// src/services/live.service.ts and src/domain/liveScore.ts; keep both in sync). A match loaded
// from the tournament's program writes its result there each time a set closes (one written by
// hand is only for the broadcast).
import type { OverlayDesign } from '../features/live/overlayDesign.ts';
import { request } from './client.ts';
import type { MatchCard, TournamentData } from './types.ts';

export type Side = 0 | 1;

export interface LiveMatchRules {
  /** Best of N sets (odd). */
  bestOf: number;
  /** Points to win a set (11). */
  gamePoints: number;
  /** Lead needed to win it (2). */
  winMargin: number;
  /** Two players a side. */
  doubles: boolean;
}

/** Who serves first, picked by the referee (in doubles also who receives first). */
export interface LiveServe {
  side: Side;
  /** Doubles: which player of that side serves first (0 or 1); 0 in singles. */
  server: Side;
  /** Doubles: which player of the other side receives first (0 or 1); 0 in singles. */
  receiver: Side;
}

/** One player of a match: their side and which of the two (always 0 in singles). */
export interface LivePlayer {
  side: Side;
  player: Side;
}

export interface LiveState {
  /** Scores of the finished sets, in order. */
  sets: [number, number][];
  /** Score of the set being played. */
  points: [number, number];
  setsWon: [number, number];
  /**
   * The set being played is won by this side: it stays on the scoreboard as it ended until the
   * referee presses «Siguiente set» (then it counts). Null while it is played.
   */
  setOver: Side | null;
  /** Who serves and who receives the next point (null before the serve is picked or at the end). */
  server: LivePlayer | null;
  receiver: LivePlayer | null;
  finished: boolean;
  winner: Side | null;
  walkover: boolean;
  /** Cards of each side, in order (TO included). */
  cards: [MatchCard[], MatchCard[]];
  /** The serve was picked: points can be scored. */
  started: boolean;
  /**
   * Doubles, a set after the first, before its first point: the pair due to serve can still
   * choose which of the two serves first (then the receiver follows from the set before).
   */
  serverChoice: boolean;
}

export interface LiveMatchView {
  id: string;
  /** 1st, 2nd… match of the table. */
  order: number;
  /** The tournament's match it shows (null: written by hand). */
  reference: string | null;
  competition: string;
  phase: string;
  /** Each side's players (two in doubles). */
  players: [string[], string[]];
  /** Each side's delegation ("ANT"; '' if none), shown next to the names; null if not given. */
  delegations: [string, string] | null;
  /** Equipos: the two teams, and the encounter's score counted on this table. */
  teams: [string, string] | null;
  encounterScore: [number, number] | null;
  rules: LiveMatchRules;
  serve: LiveServe | null;
  state: LiveState;
  /** When each side called its time-out (ISO), or null. */
  timeouts: [string | null, string | null];
  lastCard: { side: Side; card: MatchCard; at: string } | null;
  /**
   * When the set waiting on the scoreboard was won (ISO), or null: after the break between sets
   * the referee's pages start the next one by themselves.
   */
  setOverAt: string | null;
  /** There is something to undo (an event, or the serve picked). */
  canUndo: boolean;
}

export interface BoardView {
  table: number;
  /** Public code: the overlay's and the public page's URL. */
  code: string;
  /** Code of the table's referee link (the tablet at the table); null on the public side. */
  refereeCode: string | null;
  /** Id of the table's YouTube video (its broadcast), or null. */
  youtube: string | null;
  tournament: string;
  /** The match on air, or null: none (a new table, or its match taken off). */
  current: LiveMatchView | null;
  /** References of the tournament's matches already loaded on this table. */
  loaded: string[];
  /**
   * The table's other matches («Terminados»), the last one played first. Only in the answers
   * that change which match is on air (and the whole broadcast's): the rest leave it out.
   */
  played?: PlayedMatch[];
  /**
   * Only in the answer to a change that decided something of a tournament's match (a set
   * closed or reopened, a W.O.): whether its result was written in the tournament, and why not.
   */
  saved?: SavedResult;
  /** The tournament's overlay design: only on the public side (the overlay draws with it). */
  overlay?: OverlayDesign;
}

/** A match of the table that is not on air: how it ended (or how it was left). */
export interface PlayedMatch {
  id: string;
  order: number;
  /** The tournament's match it shows (null: written by hand). */
  reference: string | null;
  competition: string;
  phase: string;
  players: [string[], string[]];
  teams: [string, string] | null;
  finished: boolean;
  winner: Side | null;
  walkover: boolean;
  /** Its closed sets (each side's points). */
  sets: [number, number][];
}

/** Whether the scoreboard's result was written in the tournament's match. */
export interface SavedResult {
  ok: boolean;
  message: string;
}

export interface BroadcastView {
  tournament: string;
  role: 'organizer' | 'broadcaster';
  /**
   * The organizer's subscription isn't active: the broadcast is seen, not changed (missing on
   * an older server).
   */
  readOnly?: boolean;
  tables: number;
  /** The tables with a scoreboard, in order. */
  boards: BoardView[];
  /**
   * The tournament's last day, once it is over (midnight in Colombia): its referee links no
   * longer work. Null while they work (missing on an older server).
   */
  refereeClosedAfter?: string | null;
  /** The overlay's design, for every table (missing on an older server: the default). */
  overlay?: OverlayDesign;
}

/** The match to load on a table. */
export interface LiveMatchInput {
  reference: string | null;
  competition: string;
  phase: string;
  players: [string[], string[]];
  /** Each side's delegation ('' if none); null: not given. */
  delegations: [string, string] | null;
  /** Equipos: the encounter it belongs to (its global score) and the two teams. */
  encounter: string | null;
  teams: [string, string] | null;
  /** Best of N; null: the tournament's for the stage. */
  bestOf: number | null;
  stage: 'grupos' | 'llaves';
}

/** The names shown for a match (the same number of players a side as it has). */
export interface LiveMatchNames {
  players: [string[], string[]];
  /** Each side's delegation ('' if none); null: none. */
  delegations: [string, string] | null;
}

export type LiveEvent =
  | { type: 'point'; side: Side }
  | { type: 'adjust'; points: [number, number] }
  | { type: 'card'; side: Side; card: MatchCard }
  | { type: 'walkover'; side: Side }
  /** Doubles, a set after the first, before its first point: who of the pair serves first. */
  | { type: 'server'; player: Side }
  /** A closed set corrected (`set`: 0 the first): its score as it should be, still won. */
  | { type: 'setScore'; set: number; points: [number, number] };

export interface Broadcaster {
  id: string;
  name: string;
  email: string;
  /** When they joined (ISO). */
  since: string;
}

/** The organizer's side: the broadcast link and who joined by it. */
export interface BroadcastAccess {
  /** Code of the link (null: no link, nobody new can join). */
  code: string | null;
  broadcasters: Broadcaster[];
}

/** A tournament the account runs the broadcast of («Mis transmisiones»). */
export interface BroadcastListing {
  slug: string;
  name: string;
  startDate: string | null;
  endDate: string | null;
  location: string;
  tables: number;
}

const base = (slug: string) => `/transmision/${encodeURIComponent(slug)}`;
const tableOf = (slug: string, table: number) => `${base(slug)}/mesas/${String(table)}`;

export const broadcastApi = {
  mine: () => request<BroadcastListing[]>('GET', '/transmision'),

  join: (code: string) =>
    request<{ slug: string; name: string }>('POST', '/transmision/unirse', { code }),

  access: (slug: string) => request<BroadcastAccess>('GET', `${base(slug)}/acceso`),
  renewInvite: (slug: string) => request<BroadcastAccess>('POST', `${base(slug)}/acceso/enlace`),
  removeInvite: (slug: string) => request<BroadcastAccess>('DELETE', `${base(slug)}/acceso/enlace`),
  removeBroadcaster: (slug: string, userId: string) =>
    request<BroadcastAccess>(
      'DELETE',
      `${base(slug)}/acceso/transmisores/${encodeURIComponent(userId)}`,
    ),

  /** The tournament, read only: its matches with their table and time (the queue). */
  tournament: (slug: string) => request<TournamentData>('GET', `${base(slug)}/torneo`),
  get: (slug: string) => request<BroadcastView>('GET', base(slug)),

  openBoard: (slug: string, table: number) => request<BoardView>('PUT', tableOf(slug, table)),
  /** The overlay's design, for every table: the open overlays redraw with it at once. */
  setOverlay: (slug: string, design: OverlayDesign) =>
    request<OverlayDesign>('PUT', `${base(slug)}/overlay`, design),
  /** Stops broadcasting the table: its scoreboard goes, with its matches and links. */
  closeBoard: (slug: string, table: number) => request<null>('DELETE', tableOf(slug, table)),
  loadMatch: (slug: string, table: number, match: LiveMatchInput) =>
    request<BoardView>('POST', `${tableOf(slug, table)}/partidos`, match),
  removeMatch: (slug: string, table: number) =>
    request<BoardView>('DELETE', `${tableOf(slug, table)}/partido`),
  /** One of the table's «Terminados» back on air (to fix its score). */
  resumeMatch: (slug: string, table: number, matchId: string) =>
    request<BoardView>(
      'POST',
      `${tableOf(slug, table)}/partidos/${encodeURIComponent(matchId)}/al-aire`,
    ),
  /** The names of the match on air (and its delegations), only on the scoreboard. */
  renameMatch: (slug: string, table: number, names: LiveMatchNames) =>
    request<BoardView>('PUT', `${tableOf(slug, table)}/partido/nombres`, names),
  setServe: (slug: string, table: number, serve: LiveServe) =>
    request<BoardView>('PUT', `${tableOf(slug, table)}/partido/saque`, serve),
  addEvent: (slug: string, table: number, event: LiveEvent) =>
    request<BoardView>('POST', `${tableOf(slug, table)}/partido/eventos`, event),
  /**
   * The finished set counts for its winner and the next one starts at 0-0. `auto`: started by
   * itself after the break (nothing happens if it already started, or if that set wins the match).
   */
  nextSet: (slug: string, table: number, auto = false) =>
    request<BoardView>(
      'POST',
      `${tableOf(slug, table)}/partido/siguiente-set`,
      auto ? { auto } : undefined,
    ),
  undo: (slug: string, table: number) =>
    request<BoardView>('DELETE', `${tableOf(slug, table)}/partido/eventos/ultimo`),
  /** A card given by mistake taken away (an A takes its AR1 and AR2 with it). */
  removeCard: (slug: string, table: number, side: Side, card: MatchCard) =>
    request<BoardView>(
      'DELETE',
      `${tableOf(slug, table)}/partido/tarjetas/${String(side)}/${card}`,
    ),
  /** The table's YouTube broadcast, from its link (null takes it away). */
  setYoutube: (slug: string, table: number, url: string | null) =>
    request<BoardView>('PUT', `${tableOf(slug, table)}/youtube`, { url }),
  renewCode: (slug: string, table: number) =>
    request<BoardView>('POST', `${tableOf(slug, table)}/codigo`),
  /** A new referee link for the table (also after taking it away): the old one stops working. */
  renewRefereeCode: (slug: string, table: number) =>
    request<BoardView>('POST', `${tableOf(slug, table)}/codigo-arbitro`),
  /** Takes the table's referee link away: none works until a new one is made. */
  removeRefereeCode: (slug: string, table: number) =>
    request<BoardView>('DELETE', `${tableOf(slug, table)}/codigo-arbitro`),
  /** A new referee link for every table (e.g. each morning): the old ones stop working. */
  renewAllRefereeCodes: (slug: string) =>
    request<BroadcastView>('POST', `${base(slug)}/codigos-arbitro`),
};

const refereeBase = (code: string) => `/arbitro/${encodeURIComponent(code)}`;

/**
 * The table's referee, by its link (no login): only the match on air and the next one of the
 * table's queue.
 */
export const refereeApi = {
  get: (code: string) => request<BoardView>('GET', refereeBase(code)),
  /** The tournament, read only (the table's queue). */
  tournament: (code: string) => request<TournamentData>('GET', `${refereeBase(code)}/torneo`),
  loadMatch: (code: string, match: LiveMatchInput) =>
    request<BoardView>('POST', `${refereeBase(code)}/partidos`, match),
  setServe: (code: string, serve: LiveServe) =>
    request<BoardView>('PUT', `${refereeBase(code)}/partido/saque`, serve),
  addEvent: (code: string, event: LiveEvent) =>
    request<BoardView>('POST', `${refereeBase(code)}/partido/eventos`, event),
  nextSet: (code: string, auto = false) =>
    request<BoardView>(
      'POST',
      `${refereeBase(code)}/partido/siguiente-set`,
      auto ? { auto } : undefined,
    ),
  removeCard: (code: string, side: Side, card: MatchCard) =>
    request<BoardView>('DELETE', `${refereeBase(code)}/partido/tarjetas/${String(side)}/${card}`),
  renameMatch: (code: string, names: LiveMatchNames) =>
    request<BoardView>('PUT', `${refereeBase(code)}/partido/nombres`, names),
};

/** A table's referee page (for the tablet or phone at the table), by its referee code. */
export const refereeUrl = (code: string) =>
  `${window.location.origin}/arbitro/${encodeURIComponent(code)}`;

/** A table's overlay for OBS (a browser source), by its public code. */
export const overlayUrl = (code: string) =>
  `${window.location.origin}/vivo/${encodeURIComponent(code)}/overlay`;

/** The broadcast link to share: opened with an account, it joins the tournament's broadcast. */
export const inviteUrl = (code: string) =>
  `${window.location.origin}/transmision/unirse/${encodeURIComponent(code)}`;
