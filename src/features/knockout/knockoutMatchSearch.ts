// Finding knockout matches: by match number, a player's Nr., name or league.

import type { KnockoutMatchView, KnockoutView } from '../../api/types.ts';
import { bareNumberFromQuery, matchesPlayer, matchIdFromQuery } from '../groupStage/display.ts';
import { matchNumber } from '../print/printing.ts';

/**
 * The search of the knockout matches: a match by its number ("#23"), a player by Nr. ("nr 12")
 * or name/league; a bare number ("23") finds both the match 23 and the player with Nr. 23.
 */
export function knockoutSearch(knockout: KnockoutView, query: string) {
  const searching = query.trim() !== '';
  const matchId = matchIdFromQuery(query);
  const bareNumber = bareNumberFromQuery(query);
  const searchedId = matchId ?? (bareNumber === null ? null : Number(bareNumber));
  const nrMatch = /^nr\.?\s*(\d+)$/i.exec(query.trim());
  const searchedBib =
    bareNumber === null ? (nrMatch ? Number(nrMatch[1]) : null) : Number(bareNumber);
  const found = (match: KnockoutMatchView) => {
    if (!searching) return true;
    const id = matchNumber(knockout, match.round, match.index);
    if (matchId !== null) return id === matchId;
    if (searchedId !== null && id === searchedId) return true;
    return match.entrants.some(
      (entrant) => entrant.kind === 'player' && matchesPlayer(entrant.player, query),
    );
  };
  return { searching, matchId, searchedId, searchedBib, found };
}

/** Every knockout match with both players (the 3rd-place one included). */
export function playableMatches(knockout: KnockoutView): KnockoutMatchView[] {
  const all = [...knockout.rounds.flat(), ...(knockout.thirdPlace ? [knockout.thirdPlace] : [])];
  return all.filter((match) => match.playable);
}
