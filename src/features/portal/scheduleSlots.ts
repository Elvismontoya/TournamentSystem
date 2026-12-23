import type { PortalMatch } from './matches.ts';

/** The matches of the program at one time (`time` null: those without one, always last). */
export interface TimeSlot {
  time: string | null;
  matches: PortalMatch[];
  /** One of them is being played now. */
  live: boolean;
}

/**
 * A day's matches by their time, in the order given (Programación sorts them by when: time,
 * then table); the ones without a time go together at the end.
 */
export function timeSlots(matches: PortalMatch[], liveTables: Map<string, number>): TimeSlot[] {
  const slots = new Map<string | null, PortalMatch[]>();
  for (const match of matches) {
    const time = match.schedule?.time ?? null;
    slots.set(time, [...(slots.get(time) ?? []), match]);
  }
  return [...slots.entries()]
    .toSorted(([a], [b]) => Number(a === null) - Number(b === null))
    .map(([time, entries]) => ({
      time,
      matches: entries,
      live: entries.some((match) => liveTables.has(match.key)),
    }));
}

/**
 * What goes in one cell of the program (a time and a table): each knockout match alone, and a
 * group's matches together when the program gives the whole group to that table at that time
 * (several of them: shown folded, «Grupo 3 · 6 partidos»).
 */
export type CellItem =
  { kind: 'match'; match: PortalMatch } | { kind: 'group'; key: string; matches: PortalMatch[] };

export function cellItems(matches: PortalMatch[]): CellItem[] {
  const items: CellItem[] = [];
  const groups = new Map<string, PortalMatch[]>();
  for (const match of matches) {
    if (match.groupIndex === null) {
      items.push({ kind: 'match', match });
      continue;
    }
    const key = `${match.competition.name}|${String(match.groupIndex)}`;
    const group = groups.get(key);
    if (group) {
      group.push(match);
    } else {
      const entries = [match];
      groups.set(key, entries);
      items.push({ kind: 'group', key, matches: entries });
    }
  }
  // A group with a single match here is just that match.
  return items.map((item) =>
    item.kind === 'group' && item.matches.length === 1
      ? { kind: 'match', match: item.matches[0] }
      : item,
  );
}
