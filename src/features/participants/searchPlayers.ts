// Finding a registered player by name, league or Nr. (the pair and team forms).

import type { Player } from '../../api/types.ts';

/** Lowercase without accents, so "mejia" finds "Mejía". */
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('es')
    .trim();

export const isNumber = (text: string) => /^\d+$/.test(text.trim());

/** Players a search finds: by Nr. (digits) or by name or league (every word typed). */
export function searchPlayers(players: Player[], text: string): Player[] {
  const query = fold(text);
  if (query === '') return [];
  if (isNumber(query)) {
    return players
      .filter((player) => String(player.bib).startsWith(query))
      .sort((a, b) => a.bib - b.bib);
  }
  const words = query.split(/\s+/);
  return players
    .filter((player) => {
      const searched = fold(`${player.name} ${player.delegationCode ?? ''} ${player.delegation}`);
      return words.every((word) => searched.includes(word));
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

/** "ANDES · F · Sub 15". */
export const detailsOf = (player: Player) =>
  [player.delegationCode ?? player.delegation, player.gender, player.category]
    .filter(Boolean)
    .join(' · ');
