// What the public pages last read, kept while the page is open: going back to the list of
// tournaments, or into a tournament seen before, shows it at once (and reads it again behind),
// so the view transition between them finds both pages drawn.
import type { BoardView } from '../../api/broadcast.ts';
import type { PublicListing, PublicTournament } from '../../api/public.ts';

let listing: PublicListing[] | null = null;
const tournaments = new Map<string, { data: PublicTournament; boards: BoardView[] }>();

/** The list of public tournaments, as last read (null before the first time). */
export const cachedListing = () => listing;
export const keepListing = (list: PublicListing[]) => {
  listing = list;
};

/** A tournament's page, as last read. */
export const cachedTournament = (code: string) => tournaments.get(code) ?? null;
export const keepTournament = (code: string, data: PublicTournament, boards: BoardView[]) => {
  tournaments.set(code, { data, boards });
};

/** What the list says of a tournament (its name, sport, dates…), to head its page meanwhile. */
export const listedTournament = (code: string) =>
  listing?.find((tournament) => tournament.code === code) ?? null;
