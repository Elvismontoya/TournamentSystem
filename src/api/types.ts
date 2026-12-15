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
  /** Own age category ("U13"…), or null if not given. */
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

/** "Individual", the modalities played in pairs, and teams. */
export type PlayedModality = 'Individual' | PairModality | typeof TEAM_MODALITY;
export const PAIR_MODALITIES = ['Dobles', 'Dobles mixtos'] as const;
export type PairModality = (typeof PAIR_MODALITIES)[number];
export const TEAM_MODALITY = 'Equipos';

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

/**
 * Players of a delegation who play the team event together (2 to 4, as the system allows), in
 * one category. Men's and women's teams are apart (no mixed teams).
 */
export interface Team {
  id: string;
  modality: typeof TEAM_MODALITY;
  category: string;
  /** Its code in the federation's list (column TEAM, "101"); null when made by hand. */
  label: string | null;
  /** "ANTIOQUIA", or "ANTIOQUIA 2" when the delegation has more than one in its competition. */
  name: string;
  members: Player[];
}

/** How an encounter between two teams is played (one system for the whole tournament). */
export const TEAM_SYSTEMS = ['olimpico', 'olimpico-modificado', 'corbillon'] as const;
export type TeamSystem = (typeof TEAM_SYSTEMS)[number];

export const TEAM_SYSTEM_NAME: Record<TeamSystem, string> = {
  olimpico: 'Copa olímpica',
  'olimpico-modificado': 'Copa olímpica modificada',
  corbillon: 'Copa Corbillon',
};

/** Players a team has (min-max) and how many play each encounter (A, B, C / X, Y, Z). */
export function teamSize(system: TeamSystem): { min: number; max: number; positions: number } {
  return system === 'corbillon'
    ? { min: 2, max: 4, positions: 2 }
    : { min: 3, max: 4, positions: 3 };
}

/**
 * Who plays a competition: a player (Individual), a pair (Dobles, Dobles mixtos) or a team
 * (Equipos).
 */
export type Participant = Player | Pair | Team;

export function isPair(participant: Participant): participant is Pair {
  return 'members' in participant && participant.modality !== TEAM_MODALITY;
}

export function isTeam(participant: Participant): participant is Team {
  return 'members' in participant && participant.modality === TEAM_MODALITY;
}

/** The players of a participant: the player, or the pair's two, or the team's. */
export function playersOf(participant: Participant): Player[] {
  return 'members' in participant ? participant.members : [participant];
}

/** "Ana Pérez", "Ana Pérez / Eva Gil" for a pair, or the team's name ("ANTIOQUIA 2"). */
export function participantName(participant: Participant): string {
  if (isTeam(participant)) return participant.name;
  return playersOf(participant)
    .map((player) => player.name)
    .join(' / ');
}

/**
 * Nr. of a player, or of both players of a pair ("12 / 15"): pairs have no Nr. of their own.
 * A team has none either: its code ("101"), or nothing.
 */
export function participantBib(participant: Participant): string {
  if (isTeam(participant)) return participant.label ?? '';
  return playersOf(participant)
    .map((player) => String(player.bib))
    .join(' / ');
}

/** Delegation of a player, pair or team ("ANDES", or "ANDES / BELLO" for two leagues). */
export function participantDelegation(participant: Participant): string {
  return [...new Set(playersOf(participant).map((player) => player.delegation))].join(' / ');
}

/** Players of a team whose rankings make the team's (3; 2 in the Corbillon system). */
export const TEAM_RANKED_PLAYERS = 3;

/**
 * Ranking used to seed: the player's, the sum of the pair's two, or the sum of the team's best
 * `teamRanked` (null if none has one).
 */
export function participantRanking(
  participant: Participant,
  teamRanked: number = TEAM_RANKED_PLAYERS,
): number | null {
  const rankings = playersOf(participant)
    .map((player) => player.ranking)
    .filter((ranking): ranking is number => ranking !== null)
    .sort((a, b) => b - a);
  const counted = isTeam(participant) ? rankings.slice(0, teamRanked) : rankings;
  return counted.length === 0 ? null : counted.reduce((total, ranking) => total + ranking, 0);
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
  /** Every category played (own first; the others older). Left out: only the own one. */
  categories?: string[];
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
  /** Every category signed up for (X under SUB 15, U19…), own included. */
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
  /** Every category played (own first). Left out: the server keeps the others still allowed. */
  categories?: string[];
}
/** Points of one set: [first player, second player]; null = not entered yet. */
export type SetScore = [number | null, number | null];

/** What was entered for one match between two players (or pairs). */
export interface GameResult {
  sets: SetScore[];
  /** Final score in sets ("3-1"), in tournaments scored by sets only. */
  score?: [number | null, number | null];
  /** Side (0 = first player, 1 = second) that didn't show up. */
  walkover?: 0 | 1;
}

/**
 * Who plays an encounter between two teams, as the captains hand it in: player ids at A, B, C
 * (side 0) and X, Y, Z (side 1), in that order (A, B / X, Y in Corbillon); null = not yet.
 */
export interface TeamLineup {
  /**
   * The toss on the lineup sheet: which side of the match is the ABC team (the other is XYZ);
   * null = not told yet (the lineups and the encounter sheet wait for it).
   */
  abc: 0 | 1 | null;
  players: [string[] | null, string[] | null];
  doubles: [[string, string] | null, [string, string] | null];
  /**
   * Copa olímpica, by side of the match: who plays the ABC team's «A o B» (match 4) and the
   * XYZ team's «X o Y» (match 5), as the referee enters it; null = not told yet.
   */
  chosen: [string | null, string | null];
}

/**
 * A match, or an encounter between two teams (`lineup` and `games`; `walkover` = a team that
 * didn't show up).
 */
export interface MatchResult extends GameResult {
  lineup?: TeamLineup;
  games?: (GameResult | null)[];
}

export interface MatchSummary {
  /** Sets won by each player (in an encounter: matches won by each team). */
  sets: [number, number];
  /** Encounter only: sets won by each team in its decided matches. */
  subSets?: [number, number];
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
  /** Equipos: the encounter (null in the other modalities). */
  encounter: EncounterView | null;
}

/** One match of an encounter between two teams. */
export interface EncounterGameView {
  /** Its place in the encounter (0 = first match). */
  index: number;
  doubles: boolean;
  /** How each side reads on the scoresheet ("A", "C / A o B", "X o Y"). */
  labels: [string, string];
  /** Who plays each side (player ids), as far as the lineup tells; null = not known yet. */
  players: [string[] | null, string[] | null];
  result: GameResult;
  summary: MatchSummary;
  setWinners: (0 | 1 | null)[];
  notation: [string, string];
  /** The encounter was decided before it: it isn't played. */
  skipped: boolean;
  cards: MatchCards;
}

/** An encounter between two teams: its lineup and its five matches. */
export interface EncounterView {
  system: TeamSystem;
  lineup: TeamLineup;
  games: EncounterGameView[];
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
  /**
   * Row lengths in minutes: with a whole group `group`; with an encounter of Equipos (a
   * group's or a round's) `encounter` (the longer of the two with both); otherwise (single
   * matches) `match`.
   */
  minutes: { match: number; group: number; encounter: number };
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
  /** A player, or a team in Equipos. */
  player: Participant;
  /** Player's number inside the group (1-6). */
  number: number;
  played: number;
  won: number;
  lost: number;
  /** Sets won and lost (in Equipos: matches of the encounters). */
  setsFor: number;
  setsAgainst: number;
  /** Equipos: sets inside the encounters' matches (0 otherwise). */
  subSetsFor: number;
  subSetsAgainst: number;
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
export type TieCriterion = 'matchPoints' | 'sets' | 'subSets' | 'points' | 'draw' | 'unresolved';

export interface TieStats {
  row: StandingRow;
  matchPoints: number;
  /** In Equipos: matches. */
  setsWon: number;
  setsLost: number;
  /** Equipos: sets inside the matches. */
  subSetsWon: number;
  subSetsLost: number;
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
  /** Its round (1 except in «Grupos sucesivos», where later rounds follow the 1st). */
  round: number;
  /** Its players (Individual) or teams (Equipos). */
  players: Participant[];
  matches: MatchView[];
  table: { rows: StandingRow[]; ties: TieDetail[] };
  finished: number;
  total: number;
  complete: boolean;
  hasResults: boolean;
  /** 1st, 2nd… of the group once decided (null while pending). */
  qualifiers: (Participant | null)[];
  /** Finished, but an unresolved tie straddles the qualification cut (needs a draw). */
  qualificationPending: boolean;
}

export interface GroupStageView {
  groups: GroupView[];
  /** Registered players (or teams) not in any group. */
  withoutGroup: Participant[];
  played: number;
  total: number;
  hasResults: boolean;
  /**
   * Size the main bracket will have (power of 2; 0 in «Grupos sucesivos» and «Todos contra
   * todos»: no bracket).
   */
  knockoutSize: number;
}

/** One round of groups of «Grupos sucesivos». */
export interface GroupRoundView {
  /** 1, 2… */
  number: number;
  /** "1.ª ronda". */
  name: string;
  /** Index of its first group in groupStage.groups (its groups go one after another). */
  first: number;
  /** How many groups it has. */
  count: number;
  /** A single group: the final group. */
  final: boolean;
}

/**
 * Successive group rounds (Individual in «Grupos sucesivos»): the 1st and 2nd of each group
 * play the next round, until a single final group decides the podium.
 */
export interface GroupRoundsView {
  rounds: GroupRoundView[];
  /**
   * The round that can be drawn now (every group of the last one has its 1st and 2nd decided).
   * Null while it can't, and once the final group is drawn.
   */
  next: {
    number: number;
    name: string;
    players: number;
    groupCount: number;
    final: boolean;
  } | null;
  /** The last round can be deleted: it isn't the 1st and has no results. */
  canDeleteLast: boolean;
}

/** Name of the format where Individual plays successive group rounds. */
export const GROUP_ROUNDS_FORMAT = 'Grupos sucesivos';

/** The competition plays successive group rounds: Individual in «Grupos sucesivos». */
export function playsGroupRounds(format: string, competition: { modality: string }): boolean {
  return format === GROUP_ROUNDS_FORMAT && competition.modality === 'Individual';
}

/** Name of the format where Individual plays one group with every player. */
export const ROUND_ROBIN_FORMAT = 'Todos contra todos';

/** Most players in «Todos contra todos» (20 make 190 matches), as the server's. */
export const ROUND_ROBIN_MAX_PLAYERS = 20;

/**
 * The competition is one group with everyone, whose table is the final ranking (each player
 * at their place): Individual in «Todos contra todos».
 */
export function playsRoundRobin(format: string, competition: { modality: string }): boolean {
  return format === ROUND_ROBIN_FORMAT && competition.modality === 'Individual';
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
  /** Equipos: the encounter (null in the other modalities). */
  encounter: EncounterView | null;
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
  /** "U11", "Mayores"… */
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
  /** How an encounter between two teams is played (Equipos). */
  teamSystem: TeamSystem;
  /** A team competition has its groups drawn: the system can't change. */
  teamSystemLocked: boolean;
  /** An Individual competition has a draw: the format can't change. */
  formatLocked: boolean;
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
  teamSystem: TeamSystem;
}

/** One tournament in "Mis torneos" (GET /torneos). */
export interface TournamentSummary {
  id: string;
  name: string;
  sport: string;
  format: string;
  modalities: string[];
  categories: string[];
  /**
   * The tournament's divisions. Optional: a backend not updated yet doesn't send them (the
   * card then shows none).
   */
  divisions?: Division[];
  startDate: string | null;
  registered: number;
}

/** One line of the final ranking. */
export interface RankingEntry {
  /** Shared by players eliminated in the same round (e.g. every quarterfinal loser is 5th). */
  position: number;
  /** Last place of a shared span («5 a 10»: position 5, until 10); absent for a single place. */
  until?: number;
  /** A player, or a pair in doubles. */
  player: Participant;
  /** Where they finished: "Campeón", "Subcampeón", "Cuartos de final"… */
  reached: string;
}

/**
 * One competition: a category in a division ("U19 · Femenino"). Competitions never mix:
 * each has its own draw, matches, bracket and ranking.
 */
export interface CategoryView {
  /** "U19 · Femenino", "Dobles · U15 · Masculino", "Mixtos · U13": the key (in the routes). */
  name: string;
  modality: PlayedModality;
  category: string;
  division: Division;
  /** Players of this competition (pairs, in doubles; teams, in Equipos). */
  registered: number;
  /** Pairs of this competition (none in Individual). */
  pairs: Pair[];
  /** Teams of this competition (Equipos only). */
  teams: Team[];
  /**
   * Straight to the bracket, without groups: doubles always; Equipos with 1 or 2 teams (the
   * final directly; a lone team is the champion) or whose bracket was drawn that way.
   */
  direct: boolean;
  /** Pairs (teams) added after the bracket without groups was drawn: not in it. */
  withoutBracket: Participant[];
  /**
   * Seeds in seed order: top of the ranking, one per group (Individual); the best pairs by the
   * sum of their rankings (doubles).
   */
  seedIds: string[];
  groupStage: GroupStageView | null;
  /** «Grupos sucesivos» (Individual): its rounds of groups; null in any other competition. */
  groupRounds: GroupRoundsView | null;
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

/**
 * The groups decide the competition, without a bracket: a single group (its table), or
 * «Grupos sucesivos» (its final group).
 */
export function groupsOnly(competition: {
  singleGroup: boolean;
  groupRounds: GroupRoundsView | null;
}): boolean {
  return competition.singleGroup || competition.groupRounds !== null;
}

/** Doubles and mixed doubles have no groups: their pairs go straight into the bracket. */
export function isDirectKnockout(competition: { modality: PlayedModality }): boolean {
  return competition.modality === 'Dobles' || competition.modality === 'Dobles mixtos';
}

/** Who goes straight into a bracket without groups: the teams in Equipos, else the pairs. */
export function directEntrants(view: {
  competition: { modality: PlayedModality };
  pairs: Pair[];
  teams: Team[];
}): Participant[] {
  return view.competition.modality === TEAM_MODALITY ? view.teams : view.pairs;
}

/** Equipos: teams play groups and bracket, encounter by encounter. */
export function isTeamCompetition(competition: { modality: PlayedModality }): boolean {
  return competition.modality === TEAM_MODALITY;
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
  /** Teams of every category (their players are in `players`). */
  teams: Team[];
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
  /** Key of the competition shown ("U19 · Femenino", "Dobles · U15 · Masculino"). */
  category: string;
  /** Its modality, category and division. */
  competition: { modality: PlayedModality; category: string; division: Division };
  /** Players of this competition (Individual), highest ranking first; none in doubles. */
  players: Player[];
  /** Pairs of this competition (doubles), highest ranking first; none in Individual. */
  pairs: Pair[];
  /** Without groups: straight to the bracket (doubles; Equipos with 1 or 2 teams). */
  direct: boolean;
  /** Pairs (teams) of this competition not in its drawn bracket (added after the draw). */
  withoutBracket: Participant[];
  /** Teams of this competition (Equipos), highest ranking first; none in the others. */
  teams: Team[];
  /** Players of every category (e.g. to check a Nr. is free). */
  allPlayers: Player[];
  /** Pairs of every competition. */
  allPairs: Pair[];
  /** Teams of every competition. */
  allTeams: Team[];
  nextBib: number;
  /** Seeds (players, or pairs in doubles), in seed order. */
  seedIds: string[];
  groupStage: GroupStageView | null;
  /** «Grupos sucesivos» (Individual): its rounds of groups; null in any other competition. */
  groupRounds: GroupRoundsView | null;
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

/** League of the file → the league it really is ("Carmen de viboral" → "El Carmen de Viboral"). */
export type LeagueMap = Partial<Record<string, string>>;

/** A league of the file to import. */
export interface FileLeague {
  /** As most of its players have it written. */
  name: string;
  count: number;
  /** The league its players go to (LeagueMap), or null: it stays as it is. */
  target: string | null;
  /** Other leagues (of the file or registered) whose name looks like this one's. */
  similar: string[];
}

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
  /** Players (or teams) who will head each group, in group order. */
  seeds: Participant[];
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
    /** Team code given (column TEAM; they had none). */
    team?: string;
  }[];
  /** Pairs the labels form (same delegation, category and DB/DX label). */
  pairs: { modality: PairModality; category: string; label: string; names: [string, string] }[];
  /**
   * Labels that form no pair (alone, three or more, genders…): they don't block the import;
   * those pairs can be made by hand.
   */
  pairNotices: string[];
  /** Teams the codes form (column TEAM: same delegation, category and code). */
  teams: { category: string; label: string; delegation: string; names: string[] }[];
  /** Codes that form no team (too few or too many players, men and women…): made by hand. */
  teamNotices: string[];
  /** What the import does on its own, without blocking it (a Nr. already taken, changed). */
  notices: string[];
  /** Categories found in the file and where each goes. */
  fileCategories: FileCategory[];
  /** League codes of the file that aren't valid: the organizer can write one for each. */
  badCodes: BadCode[];
  /** The file's leagues, the ones alike next to each other (missing on an older server). */
  leagues?: FileLeague[];
  /** Leagues of the registered players not in the file: a file league can be one of them. */
  registeredLeagues?: string[];
}
