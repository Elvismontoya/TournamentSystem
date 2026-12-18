// The tournament's participants as an Excel file: the sheet "Todos" (every player, by Nr.) and
// one sheet per category with whoever plays it, in any modality: women first, then men, each by
// ranking (Libre, and mixed tournaments, all together by ranking). Each row tells what the
// player plays: their Individual categories, each pair (category and partner) and their team
// (category and name), one column per modality the tournament plays.

import type * as ExcelJS from 'exceljs';
import {
  categoriesOf,
  TEAM_MODALITY,
  type Pair,
  type PlayedModality,
  type Player,
  type Team,
} from '../../api/types.ts';
import { FREE_CATEGORY } from '../../constants/catalog.ts';
import { newWorkbook, saveWorkbook, styleHeader } from './importTemplate.ts';

/** What the list is made of. */
export interface PlayerList {
  players: Player[];
  pairs: Pair[];
  teams: Team[];
  /** The tournament's categories and modalities. */
  categories: string[];
  modalities: string[];
  /** The tournament plays the "Mixto" branch (men and women together in every category). */
  mixed: boolean;
}

/** The player's columns (title and width), then one per modality played. */
const PLAYER_COLUMNS: [string, number][] = [
  ['Nr.', 6],
  ['NOMBRE', 30],
  ['LIGA', 18],
  ['CÓDIGO', 11],
  ['GÉNERO', 9],
  ['RK_POINTS', 11],
  ['CATEGORÍA PROPIA', 13],
];
const MODALITY_COLUMNS: { modality: PlayedModality; title: string; width: number }[] = [
  { modality: 'Individual', title: 'INDIVIDUAL', width: 18 },
  { modality: 'Dobles', title: 'DOBLES', width: 34 },
  { modality: 'Dobles mixtos', title: 'DOBLES MIXTOS', width: 34 },
  { modality: TEAM_MODALITY, title: 'EQUIPOS', width: 26 },
];
/** Short columns, centered. */
const CENTERED = new Set(['Nr.', 'CÓDIGO', 'GÉNERO', 'RK_POINTS', 'CATEGORÍA PROPIA']);

const isMember = (group: Pair | Team, player: Player) =>
  group.members.some((member) => member.id === player.id);

/** What a player plays in one modality: "U13, U15", "U15 con Ana Ríos", "U15 · ANTIOQUIA 2". */
function playedIn(modality: PlayedModality, player: Player, list: PlayerList): string {
  if (modality === 'Individual') {
    return player.modalities.individual ? categoriesOf(player).join(', ') : '';
  }
  if (modality === TEAM_MODALITY) {
    return list.teams
      .filter((team) => isMember(team, player))
      .map((team) => `${team.category} · ${team.name}`)
      .join('; ');
  }
  return list.pairs
    .filter((pair) => pair.modality === modality && isMember(pair, player))
    .map((pair) => {
      const partner = pair.members.find((member) => member.id !== player.id);
      return `${pair.category} con ${partner?.name ?? '—'}`;
    })
    .join('; ');
}

/** The categories a player plays in any modality (Individual, their pairs, their team). */
function categoriesPlayed(player: Player, list: PlayerList): Set<string> {
  const groups = [...list.pairs, ...list.teams].filter((group) => isMember(group, player));
  return new Set([
    ...(player.modalities.individual ? categoriesOf(player) : []),
    ...groups.map((group) => group.category),
  ]);
}

/** Best ranking first; without ranking last (the order given is kept among equals). */
const byRanking = (players: Player[]) =>
  players.toSorted((a, b) => (b.ranking ?? -1) - (a.ranking ?? -1));

/**
 * Who plays a category, in any modality: women, then men (then without gender), each by
 * ranking; all together by ranking when it is mixed (Libre, or a tournament of the "Mixto"
 * branch).
 */
function categoryPlayers(players: Player[], category: string, list: PlayerList): Player[] {
  const inCategory = players.filter((player) => categoriesPlayed(player, list).has(category));
  if (list.mixed || category === FREE_CATEGORY) return byRanking(inCategory);
  return [
    ...byRanking(inCategory.filter((player) => player.gender === 'F')),
    ...byRanking(inCategory.filter((player) => player.gender === 'M')),
    ...byRanking(inCategory.filter((player) => player.gender === null)),
  ];
}

/** Downloads the participants: "Todos" and a sheet per category. */
export async function downloadPlayers(list: PlayerList, fileName: string) {
  const book = await newWorkbook();
  const modalities = MODALITY_COLUMNS.filter((column) => list.modalities.includes(column.modality));
  const titles = [...PLAYER_COLUMNS.map(([title]) => title), ...modalities.map((m) => m.title)];
  const widths = [...PLAYER_COLUMNS.map(([, width]) => width), ...modalities.map((m) => m.width)];

  const addSheet = (name: string, rows: Player[]) => {
    const sheet: ExcelJS.Worksheet = book.addWorksheet(name);
    sheet.addRow(titles);
    for (const player of rows) {
      sheet.addRow([
        player.bib,
        player.name,
        player.delegation,
        player.delegationCode ?? '',
        player.gender ?? '',
        player.ranking ?? '',
        player.category ?? '',
        ...modalities.map((column) => playedIn(column.modality, player, list)),
      ]);
    }
    titles.forEach((title, index) => {
      if (CENTERED.has(title)) {
        sheet.getColumn(index + 1).alignment = { vertical: 'middle', horizontal: 'center' };
      }
    });
    styleHeader(sheet, widths, 24);
  };
  const byBib = list.players.toSorted((a, b) => a.bib - b.bib);
  addSheet('Todos', byBib);
  for (const category of list.categories) {
    addSheet(category, categoryPlayers(byBib, category, list));
  }
  await saveWorkbook(book, fileName);
}
