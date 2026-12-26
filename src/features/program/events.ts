import {
  TEAM_MODALITY,
  type CategoryView,
  type Division,
  type KnockoutMatchView,
  type PlayedModality,
  type Program,
  type ProgramDay,
  type ProgramItem,
  type ProgramRow,
  type TournamentData,
} from '../../api/types.ts';
import { directBracketSize } from '../knockout/directBracket.ts';

const dayFormat = new Intl.DateTimeFormat('es', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

/** "SÁBADO 18 DE JULIO". */
export function dayTitle(date: string): string {
  return dayFormat
    .format(new Date(`${date}T00:00:00Z`))
    .replace(',', '')
    .toLocaleUpperCase('es');
}

/** "08:00" → 480. */
export const minutesOf = (time: string) => {
  const [hours = 0, mins = 0] = time.split(':').map(Number);
  return hours * 60 + mins;
};

/** 500 → "08:20" (capped at 23:59). */
export const timeOf = (minutes: number) => {
  const total = Math.min(Math.max(0, minutes), 23 * 60 + 59);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

/** Default length of a new pause row, in minutes. */
export const PAUSE_MINUTES = 60;

/**
 * How long a playing row lasts: `minutes.group` with a whole group; `minutes.encounter` with
 * an encounter of Equipos (a single one of a group, or a knockout round's), the longer of the
 * two when it has both; `minutes.match` otherwise (single matches, knockout rounds, empty).
 */
function playingMinutes(
  row: ProgramRow,
  minutes: Program['minutes'],
  teamCompetitions: ReadonlySet<string>,
): number {
  const cells = Object.values(row.cells).filter((item) => item !== undefined);
  const group = cells.some((item) => item.kind === 'group');
  const encounter = cells.some(
    (item) => item.kind !== 'group' && teamCompetitions.has(item.competition),
  );
  if (group && encounter) return Math.max(minutes.group, minutes.encounter);
  if (group) return minutes.group;
  return encounter ? minutes.encounter : minutes.match;
}

/**
 * The day's rows with their times worked out: the first row starts at the day's start and
 * each one where the previous one ends. A playing row lasts as `playingMinutes` says
 * (`teamCompetitions`: the keys of the Equipos competitions); a pause keeps its own length.
 */
export function retimeDay(
  day: ProgramDay,
  minutes: Program['minutes'],
  teamCompetitions: ReadonlySet<string> = new Set(),
): ProgramDay {
  let clock = minutesOf(day.rows.at(0)?.start ?? '08:00');
  const rows = day.rows.map((row) => {
    const length =
      row.pause !== null
        ? row.end
          ? Math.max(5, minutesOf(row.end) - minutesOf(row.start))
          : PAUSE_MINUTES
        : playingMinutes(row, minutes, teamCompetitions);
    const start = clock;
    clock += length;
    return { ...row, start: timeOf(start), end: timeOf(clock) };
  });
  return { ...day, rows };
}

/**
 * The day with `items` placed from a cell on: the first in that cell, the rest in the empty
 * tables to its right, then in the empty tables of the next rows (pauses skipped), and in new
 * rows at the end of the day (made by `newRow`) when they don't fit.
 */
export function placeItems(
  day: ProgramDay,
  rowId: string,
  table: number,
  items: ProgramItem[],
  tables: number,
  newRow: (day: ProgramDay) => ProgramRow,
): ProgramDay {
  const rows = day.rows.map((row) => ({ ...row, cells: { ...row.cells } }));
  const start = rows.findIndex((row) => row.id === rowId);
  const startRow = start < 0 ? undefined : rows.at(start);
  const pending = [...items];
  const first = pending.shift();
  if (!first || !startRow || tables < 1) return day;
  startRow.cells[String(table)] = first;
  fillEmpty(startRow, table + 1, pending, tables);
  return placeRest({ ...day, rows }, start + 1, pending, tables, newRow);
}

/** Puts `pending` (taking them out) in the empty tables of `row` from table `from` on. */
function fillEmpty(row: ProgramRow, from: number, pending: ProgramItem[], tables: number) {
  for (let number = from; number <= tables && pending.length > 0; number++) {
    if (!row.cells[String(number)]) row.cells[String(number)] = pending.shift();
  }
}

/** The day with `pending` in the empty tables of its rows from `index` on, then in new rows. */
function placeRest(
  day: ProgramDay,
  index: number,
  pending: ProgramItem[],
  tables: number,
  newRow: (day: ProgramDay) => ProgramRow,
): ProgramDay {
  for (const row of day.rows.slice(index)) {
    if (row.pause === null) fillEmpty(row, 1, pending, tables);
  }
  let result = day;
  while (pending.length > 0) {
    const row = newRow(result);
    fillEmpty(row, 1, pending, tables);
    result = { ...result, rows: [...result.rows, row] };
  }
  return result;
}

/**
 * What a cell brings: a line of items (this cell, then the next empty ones: placeItems), or
 * every group's matches turn by turn (placeTurns).
 */
export type Placement =
  | { kind: 'line'; items: ProgramItem[] }
  | { kind: 'turns'; competition: string; groups: GroupTurns[] };

/**
 * Matches of a group played at the same time (a "turn" of its order of play): half its
 * players, as they don't share anyone (1-3 and 2-4 in a group of 4; one in a group of 3).
 */
export const groupTurnSize = (players: number) => Math.max(1, Math.floor(players / 2));

/** Players of a drawn group, from its matches (positions are 0-based). */
export const groupPlayers = (matches: readonly (readonly [number, number])[]) =>
  matches.reduce((size, [home, away]) => Math.max(size, home + 1, away + 1), 0);

/** Every group's matches still to program, for turnQueue (see TurnQueue). */
export interface GroupTurns {
  groupIndex: number;
  /** Its matches not in the program yet, by their place in the order of play. */
  matchIndexes: number[];
  /** Matches it plays at the same time (groupTurnSize). */
  perTurn: number;
}

type TurnEntry = { group: number; round: number; slot: number; item: ProgramItem };

/**
 * Every group's matches in the order they go into the rows, turn by turn: each group plays
 * its matches in order of play, a turn at a time (`perTurn` matches that share no player: 1-3
 * and 2-4 in a group of 4). First every group's 1st turn (GR1 1-3, GR2 1-3… GR1 2-4, GR2
 * 2-4…), then every group's 2nd turn, and so on. A match's turn comes from its place in the
 * order of play, so matches already in the program don't shift the rest.
 */
export function turnQueue(competition: string, groups: GroupTurns[]): TurnEntry[] {
  return groups
    .flatMap((entry, group) =>
      entry.matchIndexes.map((matchIndex): TurnEntry => {
        const perTurn = Math.max(1, entry.perTurn);
        return {
          group,
          round: Math.floor(matchIndex / perTurn),
          slot: matchIndex % perTurn,
          item: { kind: 'match', competition, groupIndex: entry.groupIndex, matchIndex },
        };
      }),
    )
    .toSorted((a, b) => a.round - b.round || a.slot - b.slot || a.group - b.group);
}

/**
 * The next matches of `queue` for one row of `count` tables (taking them out of it): a group
 * only plays a turn once its previous one is in an earlier row, and never two turns in a row.
 */
export function takeTurnRow(queue: TurnEntry[], count: number): ProgramItem[] {
  // The turn each group can play in this row: its first with matches still to place.
  const next = new Map<number, number>();
  for (const entry of queue) {
    next.set(entry.group, Math.min(next.get(entry.group) ?? entry.round, entry.round));
  }
  const line: ProgramItem[] = [];
  for (let index = 0; index < queue.length && line.length < count;) {
    const entry = queue.at(index);
    if (entry && next.get(entry.group) === entry.round) {
      line.push(entry.item);
      queue.splice(index, 1);
    } else {
      index++;
    }
  }
  return line;
}

/**
 * The day with every group's matches placed turn by turn (turnQueue) in the empty tables of
 * its rows: in the chosen row from the chosen table on, then in every row after it from table
 * 1 (what other categories left free too), pauses skipped, and new rows at the end when they
 * don't fit.
 */
export function placeTurns(
  day: ProgramDay,
  rowId: string,
  table: number,
  queue: TurnEntry[],
  tables: number,
  newRow: (day: ProgramDay) => ProgramRow,
): ProgramDay {
  const start = day.rows.findIndex((row) => row.id === rowId);
  if (start < 0 || tables < 1) return day;
  let result: ProgramDay = {
    ...day,
    rows: day.rows.map((row) => ({ ...row, cells: { ...row.cells } })),
  };
  const pending = [...queue];
  let index = start;
  while (pending.length > 0) {
    while (index < result.rows.length && result.rows.at(index)?.pause !== null) index++;
    let row = result.rows.at(index);
    if (index >= result.rows.length || !row) {
      row = newRow(result);
      result = { ...result, rows: [...result.rows, row] };
      index = result.rows.length - 1;
    }
    const from = index === start ? table : 1;
    const target = row;
    const free = Array.from({ length: tables - from + 1 }, (_, step) => from + step).filter(
      (number) => !target.cells[String(number)],
    );
    takeTurnRow(pending, free.length).forEach((item, at) => {
      target.cells[String(free[at] ?? 0)] = item;
    });
    index++;
  }
  return result;
}

/** Order of each row in the program (by day, then its place in the day), by its id. */
export function rowOrders(program: Program): Map<string, number> {
  const orders = new Map<string, number>();
  program.days
    .toSorted((a, b) => a.date.localeCompare(b.date))
    .forEach((day, dayIndex) => {
      day.rows.forEach((row, rowIndex) => {
        orders.set(row.id, dayIndex * 1000 + rowIndex);
      });
    });
  return orders;
}

/** Where a cell must go so the competition plays in order. */
export interface StageLimits {
  /** Row order it must be after (the previous stage's last row), or null. */
  after: number | null;
  /** Row order it must be before (the next stage's first row), or null. */
  before: number | null;
  /** "«Ronda de 64»", "los grupos" (the previous stage). */
  afterName: string;
  /** "«Octavos de final»", "las llaves" (the next stage). */
  beforeName: string;
  /**
   * The stages next to it are knockout rounds: it can share their row (the round of 32 in the
   * free tables of the row with the last match of the 64). Groups and knockout never do.
   */
  shareRows: { after: boolean; before: boolean };
}

/**
 * The limits of an item's stage in its competition: the groups before the knockout, and each
 * round after the previous one (the 3rd place, after the semifinals) and before the next.
 */
export function stageLimits(program: Program, item: ProgramItem, rounds: number[]): StageLimits {
  const orders = rowOrders(program);
  const isRound =
    (players: number, third = false) =>
    (cell: ProgramItem) =>
      cell.kind === 'round' && cell.players === players && (cell.thirdPlace ?? false) === third;
  const isGroups = (cell: ProgramItem) => cell.kind !== 'round';
  const anyRound = (cell: ProgramItem) => cell.kind === 'round';
  const rowsOf = (matches: (cell: ProgramItem) => boolean) =>
    program.days.flatMap((day) =>
      day.rows
        .filter((row) =>
          Object.values(row.cells).some(
            (cell) => cell?.competition === item.competition && matches(cell),
          ),
        )
        .map((row) => orders.get(row.id) ?? 0),
    );
  const last = (list: number[]) => (list.length > 0 ? Math.max(...list) : null);
  const first = (list: number[]) => (list.length > 0 ? Math.min(...list) : null);
  const name = (players: number, third = false) => `«${roundName(players, third)}»`;

  if (item.kind !== 'round') {
    return {
      after: null,
      before: first(rowsOf(anyRound)),
      afterName: '',
      beforeName: 'las llaves',
      shareRows: { after: false, before: false },
    };
  }
  const { players } = item;
  const third = item.thirdPlace ?? false;
  const previous = third ? 4 : players * 2;
  const before = third
    ? null
    : first([
        ...(players > 2 ? rowsOf(isRound(players / 2)) : []),
        ...(players === 4 ? rowsOf(isRound(2, true)) : []),
      ]);
  return rounds.includes(previous)
    ? {
        after: last(rowsOf(isRound(previous))),
        before,
        afterName: name(previous),
        beforeName: players > 2 ? name(players / 2) : '',
        shareRows: { after: true, before: true },
      }
    : {
        after: last(rowsOf(isGroups)),
        before,
        afterName: 'los grupos',
        beforeName: name(players / 2),
        shareRows: { after: false, before: true },
      };
}

/** How long a row lasts, in minutes. */
export const rowMinutes = (row: ProgramRow) =>
  row.end ? minutesOf(row.end) - minutesOf(row.start) : 0;

// The events of the program grid: one per competition (modality × category × division), with
// its short code ("IM", "IF 19", "DM 15", "XD 13") and its color (blues for men, pinks for
// women, ambers for mixed), as on the federation's program sheets.

export interface ProgramEvent {
  /** Competition key ("U19 · Femenino"). */
  key: string;
  category: string;
  division: Division;
  modality: PlayedModality;
  /** Doubles or mixed doubles: no groups, only its bracket's rounds. */
  direct: boolean;
  /** Can be programmed: groups drawn, or (doubles) 2 pairs. */
  playable: boolean;
  /** Short code on the grid: set by the organizer, or a default. */
  code: string;
  /** The default code (to show as the input's placeholder). */
  defaultCode: string;
  /** Cell color (light, black text on it). */
  color: string;
  /** Groups drawn, or null before the draw. */
  groups: number | null;
  /** Each drawn group's matches in order of play, as positions ([0, 2] = "1-3"). */
  groupMatches: (readonly [number, number])[][];
  /** Knockout rounds that can be placed: players per round (64, 32… 2 = final). */
  rounds: number[];
  /**
   * Matches really played in each round, by its players (byes don't count): a round needs
   * that many tables.
   */
  roundMatches: Partial<Record<number, number>>;
  /** Is a match for 3rd place played. */
  thirdPlace: boolean;
}

// Each division's colours alternate light and dark (and shift the hue a little), so two
// categories of the same division side by side are easy to tell apart; all light enough for
// black text.
const PALETTES: Record<Division, string[]> = {
  Masculino: ['#bcd7f2', '#6fa3dc', '#9ad0e0', '#8f9fe8', '#dceaf8', '#5aa0c8'],
  Femenino: ['#f9c6dd', '#e7729f', '#f3b3e6', '#ef8f86', '#fde3ee', '#c98fd8'],
  Mixto: ['#fcd9a8', '#ec9a3c', '#f6e58d', '#e8a87c', '#fdebd3', '#d9b45a'],
};

/** "19" from "U19", "MAY" from "Mayores". */
function categoryShort(category: string): string {
  const digits = /\d+/.exec(category)?.[0];
  return digits ?? category.slice(0, 3).toLocaleUpperCase('es');
}

/** Players per round of a bracket of `size`: 64 → [64, 32, 16, 8, 4, 2]. */
function roundsOf(size: number): number[] {
  const rounds: number[] = [];
  for (let players = size; players >= 2; players /= 2) rounds.push(players);
  return rounds;
}

/**
 * Matches played in each round of a bracket of `size`. Drawn: those without a bye. Before
 * the draw: the first round plays the qualifiers beyond half the bracket (the rest get a
 * bye); each later round, half its players.
 */
function roundMatchesOf(
  size: number,
  drawn: KnockoutMatchView[][] | undefined,
  qualifiers: number,
): Partial<Record<number, number>> {
  const matches: Partial<Record<number, number>> = {};
  for (const [index, players] of roundsOf(size).entries()) {
    const round = drawn?.at(index);
    matches[players] = round
      ? round.filter((match) => match.entrants.every((entrant) => entrant.kind !== 'bye')).length
      : index === 0 && qualifiers > 0
        ? Math.max(1, qualifiers - size / 2)
        : players / 2;
  }
  return matches;
}

/**
 * The federation's event code: I (individual), D (doubles), XD (mixed doubles) or E (teams),
 * then the division's letter: "IM", "IF", "DM", "DF", "XD", "EM", "EF".
 */
function eventPrefix(competition: CategoryView): string {
  if (competition.modality === 'Dobles mixtos') return 'XD';
  const modality =
    competition.modality === 'Dobles' ? 'D' : competition.modality === 'Equipos' ? 'E' : 'I';
  return `${modality}${competition.division.charAt(0)}`;
}

/** Every competition of the tournament as an event of the program. */
export function programEvents(
  data: Pick<TournamentData, 'settings' | 'categories' | 'eventCodes'>,
): ProgramEvent[] {
  const several = data.settings.categories.length > 1;
  const used: Partial<Record<Division, number>> = {};
  return data.categories.map((competition) => {
    const { division } = competition;
    const index = used[division] ?? 0;
    used[division] = index + 1;
    const palette = PALETTES[division];
    const defaultCode = `${eventPrefix(competition)}${several ? ` ${categoryShort(competition.category)}` : ''}`;
    const { direct } = competition;
    // Doubles (and 1–2 teams): the bracket of their pairs or teams (drawn, or the one they
    // make); the rest: of the group qualifiers. Who enters it decides the first round's
    // matches before the draw.
    const directCount =
      competition.modality === TEAM_MODALITY ? competition.teams.length : competition.pairs.length;
    const size =
      competition.knockout?.size ??
      (direct ? directBracketSize(directCount) : (competition.groupStage?.knockoutSize ?? 2));
    const entrants = direct
      ? directCount
      : (competition.groupStage?.groups.length ?? 0) * data.settings.qualifiersPerGroup;
    return {
      key: competition.name,
      category: competition.category,
      division,
      modality: competition.modality,
      direct,
      // A lone pair (or team) is the champion without playing: nothing to program.
      playable: direct
        ? competition.knockout !== null || directCount >= 2
        : (competition.groupStage?.groups.length ?? 0) > 0,
      code: data.eventCodes[competition.name] ?? defaultCode,
      defaultCode,
      color: palette[index % palette.length] ?? '#d9d9d9',
      groups: competition.groupStage?.groups.length ?? null,
      groupMatches: (competition.groupStage?.groups ?? []).map((group) =>
        group.matches.map((match) => match.players),
      ),
      rounds: roundsOf(size),
      roundMatches: roundMatchesOf(size, competition.knockout?.rounds, entrants),
      thirdPlace: data.settings.thirdPlaceMatch,
    };
  });
}

/**
 * Can the competition be programmed: its groups drawn (the program is made with them), or in
 * doubles, 2 pairs (its bracket is known).
 */
export const isProgrammable = (event: ProgramEvent) => event.playable;

/**
 * Does the item still exist in its competition's draw: a group or match that a new draw left
 * out (fewer groups, smaller groups) or a round bigger than the bracket doesn't.
 */
export function itemExists(item: ProgramItem, events: ProgramEvent[]): boolean {
  const event = events.find((entry) => entry.key === item.competition);
  if (!event || !isProgrammable(event)) return false;
  if (item.kind === 'round') return event.rounds.includes(item.players);
  const matches = event.groupMatches.at(item.groupIndex);
  if (!matches) return false;
  return item.kind === 'group' || item.matchIndex < matches.length;
}

/** The day without the cells whose group, match or round no longer exists. */
export function withoutMissing(day: ProgramDay, events: ProgramEvent[]): ProgramDay {
  return {
    ...day,
    rows: day.rows.map((row) => ({
      ...row,
      cells: Object.fromEntries(
        Object.entries(row.cells).filter(([, item]) => item && itemExists(item, events)),
      ),
    })),
  };
}

/** Key of a competition's knockout round, to count its cells. */
export const roundKey = (competition: string, players: number, thirdPlace = false) =>
  `${competition}|${String(players)}${thirdPlace ? '|3' : ''}`;

/** "R64", "QF", "SF", "FINAL", "3ER P". */
export function roundLabel(players: number, thirdPlace = false): string {
  if (thirdPlace) return '3ER P';
  if (players === 2) return 'FINAL';
  if (players === 4) return 'SF';
  if (players === 8) return 'QF';
  return `R${String(players)}`;
}

/** "Semifinal", "Ronda de 64"… (for the lists). */
export function roundName(players: number, thirdPlace = false): string {
  if (thirdPlace) return 'Tercer puesto';
  if (players === 2) return 'Final';
  if (players === 4) return 'Semifinal';
  if (players === 8) return 'Cuartos de final';
  if (players === 16) return 'Octavos de final';
  return `Ronda de ${String(players)}`;
}

/** "1-3" for a drawn group's match; "P3" (3rd match) before the draw. */
export function groupMatchLabel(
  event: ProgramEvent | undefined,
  groupIndex: number,
  matchIndex: number,
): string {
  const pair = event?.groupMatches[groupIndex]?.[matchIndex];
  return pair ? `${String(pair[0] + 1)}-${String(pair[1] + 1)}` : `P${String(matchIndex + 1)}`;
}

/** What a cell says: "IM GR40", "IM GR3 1-3", "IF R64", "IM FINAL". */
export function itemLabel(item: ProgramItem, event: ProgramEvent | undefined): string {
  const code = event?.code ?? '?';
  if (item.kind === 'group') return `${code} GR${String(item.groupIndex + 1)}`;
  if (item.kind === 'match') {
    return `${code} GR${String(item.groupIndex + 1)} ${groupMatchLabel(event, item.groupIndex, item.matchIndex)}`;
  }
  return `${code} ${roundLabel(item.players, item.thirdPlace)}`;
}
