// The tournament's players as an Excel file: the sheet "Todos" (every player, by Nr.) and one
// sheet per category with whoever plays it (their own or signed up for with an X): women first,
// then men, each by ranking (Libre, and mixed tournaments, all together by ranking). The same
// columns as the import template (importTemplate.ts), so "Todos", the first sheet, can be
// imported again.

import { categoriesOf, type Player } from '../../api/types.ts';
import { FREE_CATEGORY } from '../../constants/catalog.ts';
import { HEADERS, newWorkbook, saveWorkbook, stylePlayerSheet } from './importTemplate.ts';

const teamCell = (team: string | null): string | number =>
  team === null ? '' : /^\d+$/.test(team) ? Number(team) : team;

/** A player's row: the template's columns, then an X in each other category they play. */
function playerRow(player: Player, categories: string[]): (string | number)[] {
  const played = categoriesOf(player);
  return [
    player.bib,
    player.name,
    player.delegation,
    player.delegationCode ?? '',
    player.gender ?? '',
    player.ranking ?? '',
    player.modalities.individual ? 'X' : '',
    player.modalities.doubles ?? '',
    player.modalities.mixed ?? '',
    // A team code as a number ("101"): no "number stored as text" warning.
    teamCell(player.modalities.team),
    player.category ?? '',
    ...categories.map((name) => (name !== player.category && played.includes(name) ? 'X' : '')),
  ];
}

/** Best ranking first; without ranking last (the order given is kept among equals). */
const byRanking = (players: Player[]) =>
  players.toSorted((a, b) => (b.ranking ?? -1) - (a.ranking ?? -1));

/**
 * Who plays a category, as its competitions list them: women, then men (then without
 * gender), each by ranking; all together by ranking when it is mixed (Libre, or a tournament
 * of the "Mixto" branch).
 */
function categoryPlayers(players: Player[], category: string, mixed: boolean): Player[] {
  const inCategory = players.filter((player) => categoriesOf(player).includes(category));
  if (mixed || category === FREE_CATEGORY) return byRanking(inCategory);
  return [
    ...byRanking(inCategory.filter((player) => player.gender === 'F')),
    ...byRanking(inCategory.filter((player) => player.gender === 'M')),
    ...byRanking(inCategory.filter((player) => player.gender === null)),
  ];
}

/**
 * Downloads the players: "Todos" and a sheet per category. `mixed`: the tournament plays the
 * "Mixto" branch (men and women together in every category).
 */
export async function downloadPlayers(
  players: Player[],
  categories: string[],
  mixed: boolean,
  fileName: string,
) {
  const book = await newWorkbook();
  const signUps = categories.map((name) => name.toLocaleUpperCase('es'));
  const addSheet = (name: string, rows: Player[]) => {
    const sheet = book.addWorksheet(name);
    sheet.addRow([...HEADERS, ...signUps]);
    for (const player of rows) sheet.addRow(playerRow(player, categories));
    stylePlayerSheet(sheet, signUps);
  };
  const byBib = players.toSorted((a, b) => a.bib - b.bib);
  addSheet('Todos', byBib);
  for (const category of categories) {
    addSheet(category, categoryPlayers(byBib, category, mixed));
  }
  await saveWorkbook(book, fileName);
}
