// Display helpers (not tournament rules: those live in the backend): the search box, round
// names and keys for the bracket selects.

import { isTeam, playersOf, type BracketSlot, type Participant } from '../../api/types.ts';

/** Lowercase without accents, so "mejia" matches "Mejía". */
function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

// The search box takes a name or league ("mejia", "CUN"), a player's Nr. ("12", "nr 12"), a
// group ("g3", "grupo 3") or, in Partidos, a match by its Match ID ("#23", as on the
// scoresheets). A bare number ("3") is both group 3 and Nr. 3.

/** Match ID asked for ("#23", "p23", "partido 23"), or null. */
export function matchIdFromQuery(query: string): number | null {
  const match = /^(?:#|partido|p)\s*(\d+)$/.exec(normalize(query));
  return match ? Number(match[1]) : null;
}

/** Group asked for explicitly ("g3", "grupo 3"), or null. */
export function groupNumberFromQuery(query: string): string | null {
  const match = /^(?:grupo|g)\s*(\d+)$/.exec(normalize(query));
  return match ? match[1] : null;
}

/** Bare number typed ("3"): a group number or a player's Nr. Null otherwise. */
export function bareNumberFromQuery(query: string): string | null {
  const match = /^(\d+)$/.exec(normalize(query));
  return match ? match[1] : null;
}

/** Player's Nr. typed: "nr 12" or a bare "12" ("#12" is a Match ID). Null otherwise. */
function bibFromQuery(query: string): number | null {
  const match = /^(?:nr\.?)?\s*(\d+)$/.exec(normalize(query));
  return match ? Number(match[1]) : null;
}

/**
 * True when the group passes the search: "g3" matches that group; a bare number, that group
 * or the one with that Nr.; a name or Nr. search, groups with a matching player.
 */
export function groupMatchesQuery(group: { name: string; players: Participant[] }, query: string) {
  const groupNumber = groupNumberFromQuery(query);
  if (groupNumber !== null) return group.name === groupNumber;
  if (group.name === bareNumberFromQuery(query)) return true;
  return group.players.some((player) => matchesPlayer(player, query));
}

/**
 * True when the player (or a player of a pair or team) passes the search (empty = everyone):
 * their Nr. ("12", "nr 12", "#12"), or their name or league containing the text; a team, also
 * by its name ("antioquia 2").
 */
export function matchesPlayer(participant: Participant, query: string): boolean {
  const needle = normalize(query);
  if (needle === '') return true;
  const bib = bibFromQuery(query);
  if (bib === null && isTeam(participant) && normalize(participant.name).includes(needle)) {
    return true;
  }
  return playersOf(participant).some((player) =>
    bib !== null
      ? player.bib === bib
      : normalize(player.name).includes(needle) ||
        normalize(player.delegation).includes(needle) ||
        normalize(player.delegationCode ?? '').includes(needle),
  );
}

/** Name of a round by the number of players in it. */
export function roundName(players: number): string {
  switch (players) {
    case 2:
      return 'Final';
    case 4:
      return 'Semifinal';
    case 8:
      return 'Cuartos de final';
    case 16:
      return 'Octavos de final';
    default:
      return `Ronda de ${String(players)}`;
  }
}

/**
 * Stable key for a bracket slot: "1-0" = 1st of group 1, "2-3" = 2nd of group 4, "e:<id>" = a
 * pair placed directly (doubles), "bye".
 */
export function slotKey(slot: BracketSlot): string {
  if (slot.kind === 'bye') return 'bye';
  if (slot.kind === 'entry') return `e:${slot.id}`;
  return `${String(slot.place)}-${String(slot.groupIndex)}`;
}
