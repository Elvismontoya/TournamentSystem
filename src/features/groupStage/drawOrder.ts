/*
 * The order in which a draw filled the groups, rebuilt from the groups the API returns, so
 * the groups can fill up on screen the way the draw went (GroupsPage, right after drawing).
 *
 * The server fills the groups one row at a time, so a participant's place in its group is
 * its row: 1 is the seed, 2 the second row, and so on. Seeded draw: the seeds come first,
 * group 1 → N; each following row goes by ranking (best first), which is the snake (N → 1,
 * then 1 → N…) unless a player was moved within the row to keep delegations apart; players
 * with the same ranking (or none) keep the snake's order. Without seeds the draw is random:
 * row by row, group 1 → N. Smaller groups just have no one in the last row.
 */

export interface DrawSlot {
  /** The participant's id. */
  id: string;
  /** Index of its group. */
  group: number;
  /** Its row: index of its place in the group (0 = the seed). */
  row: number;
}

export function drawOrder<P extends { id: string }>(
  groups: readonly { players: readonly P[] }[],
  rankingOf: (participant: P) => number | null,
  seeded: boolean,
): DrawSlot[] {
  const rows = Math.max(0, ...groups.map((group) => group.players.length));
  const order: DrawSlot[] = [];
  for (let row = 0; row < rows; row++) {
    const indexes = groups.map((_, index) => index);
    if (seeded && row % 2 === 1) indexes.reverse();
    const slots = indexes.flatMap((group) => {
      const participant = groups[group]?.players.at(row);
      return participant ? [{ participant, slot: { id: participant.id, group, row } }] : [];
    });
    // The seeds stay in group order; a stable sort keeps the snake's order between equals.
    if (seeded && row > 0) {
      slots.sort((a, b) => (rankingOf(b.participant) ?? -1) - (rankingOf(a.participant) ?? -1));
    }
    order.push(...slots.map(({ slot }) => slot));
  }
  return order;
}

/** Time between two participants appearing, in ms. */
const STEP_MS = 60;
/** The whole fill lasts at most about this long. */
const MAX_TOTAL_MS = 3000;
/** How long each one takes to appear (the animate-pop animation). */
const APPEAR_MS = 200;

/** Time between two participants appearing: 60 ms, less when that would pass ~3 s in all. */
export function revealStep(count: number): number {
  if (count <= 1) return STEP_MS;
  return Math.min(STEP_MS, (MAX_TOTAL_MS - APPEAR_MS) / (count - 1));
}

/** How long the whole fill lasts, from the first to the last one in place. */
export function revealDuration(count: number): number {
  return count === 0 ? 0 : (count - 1) * revealStep(count) + APPEAR_MS;
}
