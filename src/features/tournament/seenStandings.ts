import { useEffect, useState } from 'react';

/*
 * What was last seen of each standings table (a group's table, the final ranking) in this
 * browser tab, so the table can show what changed since then. Results are loaded in Partidos,
 * so the places change while the table isn't on screen: when it is shown again, the rows that
 * changed are flagged (and animated) once. Kept in memory only: after a reload, or the first
 * time a table is seen, there's nothing to compare with and nothing is flagged.
 */

export interface SeenRow {
  id: string;
  /** The place shown ("3", "5 a 8"…), or null while there's none. */
  place: string | null;
  /** The row's line in the table. */
  line: number;
  /** Qualified for the knockout (groups only). */
  qualified?: boolean;
}

export interface SeenChanges {
  /** Rows whose place changed. */
  changed: Set<string>;
  /** Rows on another line than before, with the line they were on. */
  from: Map<string, number>;
  /** Rows qualified for the first time. */
  qualified: Set<string>;
  /**
   * Grows with each change seen while the table is on screen: in the flagged rows' keys, so a
   * row that changes again plays its animation again.
   */
  round: number;
}

interface Snapshot {
  rows: Map<string, { place: string | null; line: number }>;
  /** Every row ever seen qualified. */
  qualified: Set<string>;
}

const seen = new Map<string, Snapshot>();

const NO_CHANGES: SeenChanges = {
  changed: new Set(),
  from: new Map(),
  qualified: new Set(),
  round: 0,
};

function compare(key: string | null, rows: SeenRow[], round: number): SeenChanges {
  const before = key === null ? undefined : seen.get(key);
  if (!before) return NO_CHANGES;
  const changes: SeenChanges = { changed: new Set(), from: new Map(), qualified: new Set(), round };
  for (const row of rows) {
    const was = before.rows.get(row.id);
    if (was && row.place !== null && was.place !== row.place) changes.changed.add(row.id);
    if (was && was.line !== row.line) changes.from.set(row.id, was.line);
    if (row.qualified && !before.qualified.has(row.id)) changes.qualified.add(row.id);
  }
  return changes;
}

function remember(key: string, rows: SeenRow[]) {
  const qualified = new Set(seen.get(key)?.qualified);
  for (const row of rows) if (row.qualified) qualified.add(row.id);
  seen.set(key, {
    rows: new Map(rows.map((row) => [row.id, { place: row.place, line: row.line }])),
    qualified,
  });
}

/**
 * What changed in a table since it was last seen (`key` names it: tournament, category and
 * table; null leaves the table out). Once on screen, the table counts as seen as it is.
 */
export function useSeenChanges(key: string | null, rows: SeenRow[]): SeenChanges {
  const signature = `${key ?? ''}\n${rows
    .map((row) => `${row.id}:${row.place ?? ''}:${String(row.line)}:${row.qualified ? 'q' : ''}`)
    .join('|')}`;
  const [shown, setShown] = useState(() => ({ signature, changes: compare(key, rows, 0) }));

  useEffect(() => {
    if (key !== null) remember(key, rows);
  }, [key, rows]);

  // The table changed while on screen: compared with what was shown until now.
  if (shown.signature !== signature) {
    const next = { signature, changes: compare(key, rows, shown.changes.round + 1) };
    setShown(next);
    return next.changes;
  }
  return shown.changes;
}

/** A row's key: a flagged row gets a new one each round, so its animation plays again. */
export function seenRowKey(id: string, changes: SeenChanges): string {
  const flagged = changes.changed.has(id) || changes.from.has(id) || changes.qualified.has(id);
  return flagged ? `${id}:${String(changes.round)}` : id;
}
