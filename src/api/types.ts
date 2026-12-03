// API contract: the shapes TournamentSystem-backend returns (copied from its
// src/services/tournament.view.ts and src/domain). Keep both in sync when the API changes.

export type Gender = 'F' | 'M';

/** Division by gender ("rama"): men's, women's, or mixed (both together). */
export type Division = 'Masculino' | 'Femenino' | 'Mixto';

/**
 * What each player plays. Doubles, mixed doubles and teams hold the code shared by the
 * partners/teammates ("DF1", "DX2", "201"); null = doesn't play it.
 */
export interface PlayerModalities {
  individual: boolean;
  doubles: string | null;
  mixed: string | null;
  team: string | null;
}

export interface Player {
  id: string;
  /** Registration number ("Nr."), fixed for the whole tournament. */
  bib: number;
  name: string;
  /** Delegation, league, club or team the player represents. */
  delegation: string;
  /** Short code of the delegation ("ANT"), the same for all of it; null if not given. */
  delegationCode: string | null;
  ranking: number | null;
  gender: Gender | null;
  /** Own age category ("Sub 13"…), or null if not given. */
  category: string | null;
  /** Every category played (own and older ones signed up for). Left out: only the own one. */
  categories?: string[];
  modalities: PlayerModalities;
}

/** The categories a player plays in: the ones signed up for, or just their own. */
export function categoriesOf(player: Pick<Player, 'category' | 'categories'>): string[] {
  if (player.categories && player.categories.length > 0) return player.categories;
  return player.category === null ? [] : [player.category];
}

/** "Individual" and the modalities played in pairs. */
export type PlayedModality = 'Individual' | PairModality;
export const PAIR_MODALITIES = ['Dobles', 'Dobles mixtos'] as const;
export type PairModality = (typeof PAIR_MODALITIES)[number];

/**
 * Two registered players who play doubles or mixed doubles together, in one category (the
 * older of the two players' own ones).
 */
export interface Pair {
  id: string;
  modality: PairModality;
  category: string;
  /** Its label in the federation's list ("DM1", "DX2"); null when made by hand. */
  label: string | null;
  members: [Player, Player];
}

/** Who plays a competition: a player (Individual) or a pair (Dobles, Dobles mixtos). */
export type Participant = Player | Pair;

export function isPair(participant: Participant): participant is Pair {
  return 'members' in participant;
}

/** The players of a participant: the player, or the pair's two. */
export function playersOf(participant: Participant): Player[] {
  return isPair(participant) ? participant.members : [participant];
}

/** "Ana Pérez", or "Ana Pérez / Eva Gil" for a pair. */
export function participantName(participant: Participant): string {
  return playersOf(participant)
    .map((player) => player.name)
    .join(' / ');
}

/** Nr. of a player, or of both players of a pair ("12 / 15"): pairs have no Nr. of their own. */
export function participantBib(participant: Participant): string {
  return playersOf(participant)
    .map((player) => String(player.bib))
    .join(' / ');
}

/** Delegation of a player, or of a pair ("ANDES", or "ANDES / BELLO" for two leagues). */
export function participantDelegation(participant: Participant): string {
  return [...new Set(playersOf(participant).map((player) => player.delegation))].join(' / ');
}

/** Ranking used to seed: the player's, or the sum of the pair's two (null if neither has one). */
export function participantRanking(participant: Participant): number | null {
  const rankings = playersOf(participant)
    .map((player) => player.ranking)
    .filter((ranking): ranking is number => ranking !== null);
  return rankings.length === 0 ? null : rankings.reduce((total, ranking) => total + ranking, 0);
}

/** Body of POST /participantes (a player added by hand; the Nr. is assigned). */
export interface NewPlayer {
  name: string;
  delegation: string;
  delegationCode: string | null;
  ranking: number | null;
  gender: Gender | null;
  /** One of the tournament's categories. */
  category: string;
  /** Plays the individual event. */
  individual: boolean;
}

/** A player read from a spreadsheet (import preview). */
export interface ImportedPlayer {
  name: string;
  delegation: string;
  delegationCode?: string | null;
  ranking: number | null;
  bib?: number;
  gender: Gender | null;
  category: string | null;
  /** Every category signed up for (X under SUB 15, Sub 19…), own included. */
  categories?: string[];
  modalities: PlayerModalities;
}

/** Body of PUT /participantes/:playerId: everything editable (the Nr. is required). */
export interface PlayerUpdate {
  name: string;
  delegation: string;
  delegationCode: string | null;
  ranking: number | null;
  bib: number;
  gender: Gender | null;
  category: string | null;
}
/** Points of one set: [first player, second player]; null = not entered yet. */
export type SetScore = [number | null, number | null];

export interface MatchResult {
  sets: SetScore[];
  /** Final score in sets ("3-1"), in tournaments scored by sets only. */
  score?: [number | null, number | null];
  /** Side (0 = first player, 1 = second) that didn't show up. */
  walkover?: 0 | 1;
}

export interface MatchSummary {
  /** Sets won by each player. */
  sets: [number, number];
  /** Game points won by each player in the decided sets. */
  points: [number, number];
  /** Number of sets that count toward the result. */
  decidedSets: number;
  started: boolean;
  finished: boolean;
  winner: 0 | 1 | null;
  walkover: boolean;
}

export interface MatchView {
  /** Match number inside the group (order of play). */
  index: number;
  /** Positions inside the group (0-based) of the two players. */
  players: [number, number];
  result: MatchResult;
  summary: MatchSummary;
  /** Winner of each entered set (null = not entered or not a valid set). */
  setWinners: (0 | 1 | null)[];
  /** Scoresheet shorthand from each player's side ("5, -9, 6" or "W.O."). */
  notation: [string, string];
  /** Day, time and table: its own, or else the group's in the program (null if neither). */
  schedule: ScheduleView | null;
  /** The schedule set on this match by hand (it wins over the program's). */
  ownSchedule: MatchSchedule | null;
  /** Cards and time-out of each side (A, AR1, AR2, TO). */
  cards: MatchCards;
}

/** A match's day, time and table as shown: its own, or the one the program gives it. */
export interface ScheduleView extends MatchSchedule {
  /** End of the program's time row (when it comes from the program). */
  end: string | null;
  /** From the program (the group's block or the round's cell), not set on the match. */
  fromProgram: boolean;
}

/**
 * What goes in a cell of the program: a whole group, one match of a group (it wins over its
 * group's cell), or a match of a knockout round.
 */
export type ProgramItem =
  | { kind: 'group'; competition: string; groupIndex: number }
  | { kind: 'match'; competition: string; groupIndex: number; matchIndex: number }
  | { kind: 'round'; competition: string; players: number; thirdPlace?: boolean };

/** A row of a day: a time range with a cell per table, or a pause across ("ALMUERZO"). */
export interface ProgramRow {
  id: string;
  start: string;
  end: string | null;
  /** Text of a pause row; null for a playing row. */
  pause: string | null;
  /** What each table plays, by table number ("1", "2"…). */
  cells: Partial<Record<string, ProgramItem>>;
}

export interface ProgramDay {
  id: string;
  date: string;
  rows: ProgramRow[];
}

export interface Program {
  days: ProgramDay[];
  /** Row lengths in minutes: with a whole group `group`, otherwise (single matches) `match`. */
  minutes: { match: number; group: number };
}

/** When and where a match is played (each part may be empty). */
/**
 * What the umpire shows a player in a match: A = yellow, AR1 = yellow/red (1 point to the
 * opponent), AR2 = yellow/red (2 points), TO = time-out.
 */
export const MATCH_CARDS = ['A', 'AR1', 'AR2', 'TO'] as const;
export type MatchCard = (typeof MATCH_CARDS)[number];

/** A card given, with why (the umpire's reason; none for a time-out). */
export interface GivenCard {
  card: MatchCard;
  reason: string | null;
}

/** The cards of each side of a match (side 0 and side 1), in order. */
export type MatchCards = [GivenCard[], GivenCard[]];

export interface MatchSchedule {
  /** ISO date (YYYY-MM-DD). */
  date: string | null;
  /** 24-hour time (HH:MM). */
  time: string | null;
  table: number | null;
}

/** Which match to schedule: a group match or a knockout one. */
export type ScheduleTarget =
  | { phase: 'groups'; groupIndex: number; matchIndex: number }
  | { phase: 'knockout'; round: number; matchIndex: number };

export interface StandingRow {
  player: Player;
  /** Player's number inside the group (1-6). */
  number: number;
  played: number;
  won: number;
  lost: number;
  setsFor: number;
  setsAgainst: number;
  pointsFor: number;
  pointsAgainst: number;
  /** Group points (per the tournament's settings; by default 2 per win, 1 per loss, 0 per W.O.). */
  points: number;
  /** Current position (1 = leader). */
  position: number;
  /** In a tie no criterion could break (needs a draw). */
  tieUnresolved: boolean;
}

/**
 * Criterion that finally separated a tie: 'draw' when nothing did and the organizer set the
 * order (by a draw); 'unresolved' while that order is missing.
 */
export type TieCriterion = 'matchPoints' | 'sets' | 'points' | 'draw' | 'unresolved';

export interface TieStats {
  row: StandingRow;
  matchPoints: number;
  setsWon: number;
  setsLost: number;
  pointsWon: number;
  pointsLost: number;
}

export interface TieDetail {
  /** Group points shared by the tied players. */
  points: number;
  /** Tied players in their final order, with their results between them. */
  players: TieStats[];
  decidedBy: TieCriterion;
}

export interface GroupView {
  name: string;
  players: Player[];
  matches: MatchView[];
  table: { rows: StandingRow[]; ties: TieDetail[] };
  finished: number;
  total: number;
  complete: boolean;
  hasResults: boolean;
  /** 1st, 2nd… of the group once decided (null while pending). */
  qualifiers: (Player | null)[];
  /** Finished, but an unresolved tie straddles the qualification cut (needs a draw). */
  qualificationPending: boolean;
}

export interface GroupStageView {
  groups: GroupView[];
  /** Registered players not in any group. */
  withoutGroup: Player[];
  played: number;
  total: number;
  hasResults: boolean;
  /** Size the main bracket will have (power of 2). */
  knockoutSize: number;
}

/**
 * What occupies a bracket position: a group qualifier (1st or 2nd of a group), a pair placed
 * directly (doubles have no groups: by its id) or a bye.
 */
export type BracketSlot =
  | { kind: 'qualifier'; place: 1 | 2; groupIndex: number }
  | { kind: 'entry'; id: string }
  | { kind: 'bye' };

export interface KnockoutDraw {
  /** Bracket size (power of 2): 8, 16, 32, 64… */
  size: number;
  /** slots[0] is position 1 (top of the bracket). */
  slots: BracketSlot[];
  /** Rules a hand-made draw doesn't meet (shown to the organizer). */
  warnings: string[];
}

/** Who occupies one side of a knockout match ("player": a player or, in doubles, a pair). */
export type Entrant =
  | { kind: 'player'; player: Participant }
  /** Empty position: the other side passes straight through. */
  | { kind: 'bye' }
  /** Not known yet (group not finished, or the previous match not played). */
  | { kind: 'pending' };

export interface KnockoutMatchView {
  /** 0 = first round; the last round is the final. */
  round: number;
  /** Match number inside its round (0 = top). */
  index: number;
  /** "Cuartos de final", "Final"… */
  roundName: string;
  entrants: [Entrant, Entrant];
  result: MatchResult;
  summary: MatchSummary;
  setWinners: (0 | 1 | null)[];
  notation: [string, string];
  /** Both players known: results can be entered. */
  playable: boolean;
  /** Who goes on: the winner, the side facing a bye, or pending. */
  advances: Entrant;
  /** The winner already has results in the next match: this one can't change. */
  locked: boolean;
  /** Day, time and table: its own, or else the program's (null if neither). */
  schedule: ScheduleView | null;
  /** The schedule set on this match by hand (it wins over the program's). */
  ownSchedule: MatchSchedule | null;
  /** Cards and time-out of each side (A, AR1, AR2, TO). */
  cards: MatchCards;
}

export interface KnockoutView extends KnockoutDraw {
  /** Every round's matches; the last round holds the final. */
  rounds: KnockoutMatchView[][];
  /**
   * Match for 3rd place between the semifinal losers (round = the final's round, index 1),
   * or null if it isn't played (then both share 3rd place).
   */
  thirdPlace: KnockoutMatchView | null;
  champion: Participant | null;
  /** Final decided and, if it is played, the match for 3rd place too. */
  finished: boolean;
  /** Any knockout result entered: the draw and the group stage can't change. */
  hasResults: boolean;
  /** Matches with two players, and how many of them are finished. */
  playable: number;
  played: number;
  /** Matches of the group stage: knockout match IDs go on after them (unique in the competition). */
  groupMatches: number;
}

/** Results entered with the points of each set ("points": 11-8…) or only the final score ("sets": 3-1). */
export type Scoring = 'points' | 'sets';

export interface Settings {
  sport: string;
  format: string;
  /** "Individual", "Dobles"… */
  modalities: string[];
  /** "Sub 11", "Mayores"… */
  categories: string[];
  /** Masculino and/or Femenino, or Mixto alone. */
  divisions: Division[];
  /** ISO dates (YYYY-MM-DD), or null if not set. */
  startDate: string | null;
  endDate: string | null;
  location: string;
  /** Tables available to play on. */
  tables: number;
  minGroupSize: number;
  maxGroupSize: number;
  defaultGroupSize: number;
  /** 1 or 2. */
  qualifiersPerGroup: number;
  /** The top of the ranking heads the groups in the draw. */
  seeded: boolean;
  scoring: Scoring;
  /** Group matches: best of N sets. */
  setsPerMatch: number;
  setsToWin: number;
  gamePoints: number;
  winMargin: number;
  knockoutSetsPerMatch: number;
  /** The semifinal losers play for 3rd place; when false, both share 3rd place. */
  thirdPlaceMatch: boolean;
  pointsWin: number;
  pointsLoss: number;
  pointsWalkover: number;
  /** Results were entered: match rules (sets, scoring, points per set, margin) can't change. */
  rulesLocked: boolean;
  /** Knockout results were entered: knockoutSetsPerMatch and qualifiers can't change. */
  knockoutRulesLocked: boolean;
  /** The match for 3rd place has results: it can't be turned off. */
  thirdPlaceLocked: boolean;
}

/** Body of POST /torneos (creation wizard) and PUT /configuracion: name plus every setting. */
export interface SettingsUpdate {
  name: string;
  sport: string;
  format: string;
  modalities: string[];
  categories: string[];
  divisions: Division[];
  startDate: string | null;
  endDate: string | null;
  location: string;
  tables: number;
  defaultGroupSize: number;
  qualifiersPerGroup: number;
  seeded: boolean;
  scoring: Scoring;
  setsPerMatch: number;
  gamePoints: number;
  winMargin: number;
  knockoutSetsPerMatch: number;
  thirdPlaceMatch: boolean;
  pointsWin: number;
  pointsLoss: number;
  pointsWalkover: number;
}

/** One tournament in "Mis torneos" (GET /torneos). */
export interface TournamentSummary {
  id: string;
  name: string;
  sport: string;
  format: string;
  modalities: string[];
  categories: string[];
  startDate: string | null;
  registered: number;
}

/** One line of the final ranking. */
export interface RankingEntry {
  /** Shared by players eliminated in the same round (e.g. every quarterfinal loser is 5th). */
  position: number;
  /** A player, or a pair in doubles. */
  player: Participant;
  /** Where they finished: "Campeón", "Subcampeón", "Cuartos de final"… */
  reached: string;
}

/**
 * One competition: a category in a division ("Sub 19 · Femenino"). Competitions never mix:
 * each has its own draw, matches, bracket and ranking.
 */
export interface CategoryView {
  /** "Sub 19 · Femenino", "Dobles · Sub 15 · Masculino", "Mixtos · Sub 13": the key (in the routes). */
  name: string;
  modality: PlayedModality;
  category: string;
  division: Division;
  /** Players of this competition (pairs, in doubles). */
  registered: number;
  /** Pairs of this competition (none in Individual). */
  pairs: Pair[];
  /** Pairs formed after the bracket was drawn: not in it until redrawn or put on a bye. */
  withoutBracket: Pair[];
  /**
   * Seeds in seed order: top of the ranking, one per group (Individual); the best pairs by the
   * sum of their rankings (doubles).
   */
  seedIds: string[];
  groupStage: GroupStageView | null;
  knockout: KnockoutView | null;
  /** Final ranking (every player who played), once the knockout is over; null before. */
  ranking: RankingEntry[] | null;
  /** A single group: no knockout, its table is the final result. */
  singleGroup: boolean;
  /** Winner of the competition (knockout final, or 1st of a single group): a player or a pair. */
  champion: Participant | null;
  /** Over: knockout decided (with 3rd place if played), or single group fully played. */
  finished: boolean;
}

/** Doubles and mixed doubles have no groups: their pairs go straight into the bracket. */
export function isDirectKnockout(competition: { modality: PlayedModality }): boolean {
  return competition.modality !== 'Individual';
}

/** What the API returns for a tournament: every category's competition. */
export interface TournamentData {
  id: string;
  name: string;
  /** Account that created it: only its owner can change it (anyone can see it). */
  ownerId: string;
  settings: Settings;
  /** Registered players of every category, highest ranking first. */
  players: Player[];
  /** Pairs of doubles and mixed doubles of every category (their players are in `players`). */
  pairs: Pair[];
  /** Nr. a new player gets if none is given (unique in the whole tournament). */
  nextBib: number;
  /** One competition per modality, category and division. */
  categories: CategoryView[];
  /** The event's program, shared by every competition (days × time rows × tables). */
  program: Program;
  /** Short codes set by the organizer per competition (the rest use a default). */
  eventCodes: Partial<Record<string, string>>;
}

/**
 * What the dashboard pages show: the tournament with the competition of the category chosen
 * in the header (built from TournamentData in useTournament).
 */
export interface TournamentView {
  id: string;
  name: string;
  /** Account that created it: only its owner can change it (anyone can see it). */
  ownerId: string;
  settings: Settings;
  /** Key of the competition shown ("Sub 19 · Femenino", "Dobles · Sub 15 · Masculino"). */
  category: string;
  /** Its modality, category and division. */
  competition: { modality: PlayedModality; category: string; division: Division };
  /** Players of this competition (Individual), highest ranking first; none in doubles. */
  players: Player[];
  /** Pairs of this competition (doubles), highest ranking first; none in Individual. */
  pairs: Pair[];
  /** Pairs of this competition not in its drawn bracket (formed after the draw). */
  withoutBracket: Pair[];
  /** Players of every category (e.g. to check a Nr. is free). */
  allPlayers: Player[];
  /** Pairs of every competition. */
  allPairs: Pair[];
  nextBib: number;
  /** Seeds (players, or pairs in doubles), in seed order. */
  seedIds: string[];
  groupStage: GroupStageView | null;
  knockout: KnockoutView | null;
  /** Final ranking (every player who played), once the knockout is over; null before. */
  ranking: RankingEntry[] | null;
  /** A single group: no knockout, its table is the final result. */
  singleGroup: boolean;
  /** Winner of the competition (knockout final, or 1st of a single group): a player or a pair. */
  champion: Participant | null;
  /** Over: knockout decided (with 3rd place if played), or single group fully played. */
  finished: boolean;
}

/** A category found in an import file and where its players go. */
export interface FileCategory {
  /** As written in the file ("" when the cell is empty). */
  name: string;
  count: number;
  /** Tournament category its players go to; null = not imported (or not assigned yet). */
  target: string | null;
  /** False while it isn't assigned (the import can't go on). */
  assigned: boolean;
}

/** File category → tournament category, or null = don't import. */
export type CategoryMap = Partial<Record<string, string | null>>;

/** Invalid league code of the file → the code written for it (missing = no code). */
export type CodeMap = Partial<Record<string, string>>;

/** A league code of the file that isn't a valid code (more than 10 letters, spaces…). */
export interface BadCode {
  /** As in the file. */
  code: string;
  /** Players to import with it. */
  count: number;
  /** The valid code written for it, or null: imported without code. */
  replacement: string | null;
}

export interface DrawPreview {
  groupSize: number;
  groupCount: number;
  sizes: number[];
  /** Players who will head each group, in group order. */
  seeds: Player[];
  /** Match order for each group size present. */
  orders: { size: number; pairs: [number, number][] }[];
}

export interface ImportPreview {
  players: ImportedPlayer[];
  /** One message per row with a problem. */
  errors: string[];
  /**
   * Rows that play nothing of this tournament: no X in IND, and no DB/DX label of a modality
   * it plays.
   */
  skipped: number;
  /** Players of file categories marked "No importar". */
  skippedByCategory: number;
  /** Rows of players already registered (same name and category): not added again. */
  skippedExisting: number;
  /**
   * Players already registered that the file signs up for more: categories newly marked,
   * individual, or a doubles (DB) / mixed (DX) label they didn't have.
   */
  updates: {
    playerId: string;
    name: string;
    add: string[];
    individual?: true;
    doubles?: string;
    mixed?: string;
  }[];
  /** Pairs the labels form (same delegation, category and DB/DX label). */
  pairs: { modality: PairModality; category: string; label: string; names: [string, string] }[];
  /**
   * Labels that form no pair (alone, three or more, genders…): they don't block the import;
   * those pairs can be made by hand.
   */
  pairNotices: string[];
  /** What the import does on its own, without blocking it (a Nr. already taken, changed). */
  notices: string[];
  /** Categories found in the file and where each goes. */
  fileCategories: FileCategory[];
  /** League codes of the file that aren't valid: the organizer can write one for each. */
  badCodes: BadCode[];
}
