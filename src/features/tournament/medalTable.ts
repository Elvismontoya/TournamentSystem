// The event's general podium: the medals of every finished competition, added up by league
// (delegation), as the federation's general standings.

import { playersOf, type CategoryView } from '../../api/types.ts';

/** A league's medals in the whole event. */
export interface LeagueMedals {
  /** Its name ("Liga de Antioquia"). */
  name: string;
  /** Its code ("ANT"), if any. */
  code: string | null;
  gold: number;
  silver: number;
  bronze: number;
  /** Place in the medal table: shared by leagues with the same golds, silvers and bronzes. */
  position: number;
}

/** The medal of a final place, or null below 3rd. */
const medalOf = (position: number) =>
  position === 1 ? 'gold' : position === 2 ? 'silver' : position === 3 ? 'bronze' : null;

/**
 * Medals by league, from the final ranking of every finished competition: 1st gold, 2nd
 * silver, each 3rd bronze. A pair of two leagues gives the medal to both. Ordered by golds,
 * then silvers, then bronzes (then by name).
 */
export function medalTable(competitions: CategoryView[]): LeagueMedals[] {
  const byLeague = new Map<string, Omit<LeagueMedals, 'position'>>();
  for (const competition of competitions) {
    if (!competition.finished) continue;
    for (const entry of competition.ranking ?? []) {
      const kind = medalOf(entry.position);
      if (kind === null) continue;
      // Each league of the medalist once (a team, or a pair of one league, counts once).
      const leagues = new Map<string, { name: string; code: string | null }>();
      for (const player of playersOf(entry.player)) {
        const key = player.delegation.trim().toLocaleLowerCase('es');
        if (key !== '' && !leagues.has(key)) {
          leagues.set(key, { name: player.delegation.trim(), code: player.delegationCode });
        }
      }
      for (const [key, league] of leagues) {
        const known = byLeague.get(key) ?? { ...league, gold: 0, silver: 0, bronze: 0 };
        if (!known.code && league.code) known.code = league.code;
        known[kind] += 1;
        byLeague.set(key, known);
      }
    }
  }
  const sorted = [...byLeague.values()].sort(
    (a, b) =>
      b.gold - a.gold ||
      b.silver - a.silver ||
      b.bronze - a.bronze ||
      a.name.localeCompare(b.name, 'es'),
  );
  // Leagues with the same medals share the place of the first of them.
  return sorted.map((league) => ({
    ...league,
    position:
      sorted.findIndex(
        (other) =>
          other.gold === league.gold &&
          other.silver === league.silver &&
          other.bronze === league.bronze,
      ) + 1,
  }));
}
