import { playersOf, type Player, type ScheduleView, type TournamentData } from '../../api/types.ts';

// Players in two tables of the same time row of the program: someone in two categories
// programmed at the same time, or group matches of the same player put together by hand. Read
// from where the server says every match is played (each match's schedule: the program's, or
// its own set by hand), so whole groups, single matches and knockout rounds all count. Only a
// warning: nothing is blocked.

/** A player's place at a time: the table and where they play there. */
export interface Seat {
  table: number;
  /** "IM 13 · Grupo 3" / "IM 11 · Octavos de final". */
  where: string;
}

/** One clash shown on a cell: who, and the other tables where they also play then. */
export interface Clash {
  player: Player;
  /** The other tables of the row where they play. */
  others: number[];
}

/** Clashes by row ("date|HH:MM") and table. */
export type RowClashes = Map<string, Map<number, Clash[]>>;

/** A clash for the list above the grid: who, when, and where they play then. */
export interface ClashEntry {
  date: string;
  time: string;
  player: Player;
  seats: Seat[];
}

export interface ProgramClashes {
  byCell: RowClashes;
  list: ClashEntry[];
}

export const rowKey = (date: string, time: string) => `${date}|${time}`;

/**
 * Every clash of the program: for each time (date and start of a row), the players who play in
 * more than one table, on each of those tables.
 */
export function programClashes(data: TournamentData): ProgramClashes {
  // date|time → player id → the player and the tables where they play.
  const seats = new Map<string, Map<string, { player: Player; seats: Seat[] }>>();
  const seat = (schedule: ScheduleView | null, players: (Player | null)[], where: string) => {
    if (!schedule?.date || !schedule.time || schedule.table === null) return;
    const key = rowKey(schedule.date, schedule.time);
    const atTime = seats.get(key) ?? new Map<string, { player: Player; seats: Seat[] }>();
    seats.set(key, atTime);
    for (const player of players) {
      if (!player) continue;
      const entry = atTime.get(player.id) ?? { player, seats: [] };
      // A whole group puts all its matches on the same table: one seat there.
      if (!entry.seats.some((taken) => taken.table === schedule.table)) {
        entry.seats.push({ table: schedule.table, where });
      }
      atTime.set(player.id, entry);
    }
  };

  for (const competition of data.categories) {
    for (const group of competition.groupStage?.groups ?? []) {
      for (const match of group.matches) {
        seat(
          match.schedule,
          // Every player of a team counts.
          match.players.flatMap((position) => {
            const participant = group.players.at(position);
            return participant ? playersOf(participant) : [];
          }),
          `${competition.name} · Grupo ${group.name}`,
        );
      }
    }
    const knockout = competition.knockout;
    const matches = [
      ...(knockout?.rounds.flat() ?? []),
      ...(knockout?.thirdPlace ? [knockout.thirdPlace] : []),
    ];
    for (const match of matches) {
      seat(
        match.schedule,
        // Each player of a pair counts: they can't be at two tables either.
        match.entrants.flatMap((entrant) =>
          entrant.kind === 'player' ? playersOf(entrant.player) : [],
        ),
        `${competition.name} · ${match.roundName}`,
      );
    }
  }

  const clashes: RowClashes = new Map();
  const list: ClashEntry[] = [];
  for (const [key, players] of seats) {
    for (const { player, seats: taken } of players.values()) {
      if (taken.length < 2) continue;
      const [date = '', time = ''] = key.split('|');
      list.push({ date, time, player, seats: taken });
      const tables = clashes.get(key) ?? new Map<number, Clash[]>();
      clashes.set(key, tables);
      for (const { table } of taken) {
        const cellList = tables.get(table) ?? [];
        cellList.push({
          player,
          others: taken.map((other) => other.table).filter((other) => other !== table),
        });
        tables.set(table, cellList);
      }
    }
  }
  list.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  return { byCell: clashes, list };
}

/** "Juan Pérez también juega en la mesa 3" (one line per player). */
export function clashText(clashes: Clash[]): string {
  return clashes
    .map(
      ({ player, others }) =>
        `${player.name} también juega en ${others.length === 1 ? 'la mesa' : 'las mesas'} ${others.join(', ')}`,
    )
    .join('\n');
}
