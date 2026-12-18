// Pairs of doubles and mixed doubles: how they are named and where they are.

import type { Pair, PairModality, Player, TournamentData } from '../../api/types.ts';
import { CATEGORIES, FREE_CATEGORY } from '../../constants/catalog.ts';

/** "Dobles femenino · U13", "Dobles mixtos · U15". */
export function pairCompetitionName(
  pair: Pick<Pair, 'modality' | 'category'> & { members: Pick<Player, 'gender'>[] },
): string {
  if (pair.modality === 'Dobles mixtos') return `Dobles mixtos · ${pair.category}`;
  const branch = pair.members.at(0)?.gender === 'F' ? 'femenino' : 'masculino';
  return `Dobles ${branch} · ${pair.category}`;
}

/**
 * How old a category is, by the catalog's order (U11 = 0 … Mayores); unknown: oldest. Libre
 * counts as Mayores (both are the adults').
 */
export function categoryAge(category: string): number {
  const name = category === FREE_CATEGORY ? 'Mayores' : category;
  const index = CATEGORIES.findIndex((item) => item.name === name);
  return index === -1 ? CATEGORIES.length : index;
}

/**
 * The other categories a player of `own` may sign up for: the tournament's not younger than
 * theirs (nobody plays down), in the tournament's order.
 */
export const olderCategories = (categories: string[], own: string): string[] =>
  categories.filter((category) => category !== own && categoryAge(category) >= categoryAge(own));

/**
 * The categories sent to the server for a player: the own one first (unless `ownPlayed` is
 * false: they only play up), then the others chosen that are still allowed (in the
 * tournament's order). With none of the others, the own one always.
 */
export function playedCategories(
  categories: string[],
  own: string,
  chosen: string[],
  ownPlayed = true,
): string[] {
  const others = olderCategories(categories, own).filter((name) => chosen.includes(name));
  return [...(ownPlayed || others.length === 0 ? [own] : []), ...others];
}

/** A player's own category for a pair or team: Libre (Individual only) pairs up in Mayores. */
export const groupedCategoryOf = (category: string): string =>
  category === FREE_CATEGORY ? 'Mayores' : category;

/**
 * The youngest category two players can play together: the older of their own ones (nobody
 * plays down). Null if one has no category.
 */
export function lowestPairCategory(a: Player, b: Player): string | null {
  if (a.category === null || b.category === null) return null;
  const [first, second] = [groupedCategoryOf(a.category), groupedCategoryOf(b.category)];
  return categoryAge(second) > categoryAge(first) ? second : first;
}

/** Ids of the pairs in a drawn bracket (they can't be separated). */
export function pairsInBracket(data: TournamentData): Set<string> {
  const ids = new Set<string>();
  for (const competition of data.categories) {
    for (const slot of competition.knockout?.slots ?? []) {
      if (slot.kind === 'entry') ids.add(slot.id);
    }
  }
  return ids;
}

/** Players with a DB or DX label (from the list) who have no pair in that modality yet. */
export function unpairedLabels(players: Player[], pairs: Pair[]): number {
  const paired = (modality: PairModality, player: Player) =>
    pairs.some(
      (pair) =>
        pair.modality === modality && pair.members.some((member) => member.id === player.id),
    );
  return players.filter(
    (player) =>
      (player.modalities.doubles !== null && !paired('Dobles', player)) ||
      (player.modalities.mixed !== null && !paired('Dobles mixtos', player)),
  ).length;
}
