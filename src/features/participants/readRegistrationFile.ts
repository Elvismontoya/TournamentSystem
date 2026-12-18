// Reads a league's registration file (the tournament's template, registrationTemplate.ts):
// the players of "Jugadores" (each with the number of that file) and, in Individual, Equipos
// and Dobles, each block (a competition, or a team), found by its title wherever it is. A
// cell of a block takes a player: the list's "8-SANCHEZ Matias", or just their number. The
// server checks everything else. SheetJS reads it; it is loaded only when a file is chosen.

import type * as SheetJS from 'xlsx';
import type { CategoryView, SheetEntry, SheetFile, SheetPlayer } from '../../api/types.ts';
import { nameKey } from './delegations.ts';
import {
  blockSlots,
  blockTitles,
  ENTRY_SHEETS,
  entrySheetOf,
  type EntrySheet,
  LEAGUES_SHEET,
  PLAYERS_SHEET,
  type Slot,
} from './registrationTemplate.ts';

/** File types offered by the file picker: the template is an Excel book. */
export const REGISTRATION_FILE_ACCEPT =
  '.xlsx,.xlsm,.xls,.ods,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel';

/** A file read: what goes to the server, and what the file itself has wrong. */
export interface ReadFile {
  sheet: SheetFile;
  /** Cells that can't be read (a number that isn't one…): they block the import. */
  problems: string[];
  /** Blocks of competitions the tournament doesn't play: left out. */
  unknownBlocks: string[];
}

/** A sheet's size and the value of each cell (row and column from 0). */
interface Sheet {
  rows: number;
  columns: number;
  at: (row: number, column: number) => unknown;
}

/** A cell as text: numbers as written, the rest trimmed. */
function text(value: unknown): string {
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') return value.trim();
  return '';
}

/** "Categoría propia" → "CATEGORIA PROPIA": a header to compare. */
const headerKey = (value: unknown) =>
  text(value)
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .toUpperCase();

/** The number in a cell: 7, "7" or the list's "7 - NAME"; null when empty, NaN when not one. */
function numberIn(value: unknown): number | null {
  if (typeof value === 'number') return Number.isInteger(value) && value > 0 ? value : Number.NaN;
  const written = text(value);
  if (written === '') return null;
  const match = /^(\d+)\s*(?:-|$)/.exec(written);
  return match ? Number(match[1]) : Number.NaN;
}

/** Reads the leagues' registration file of one league. */
export async function readRegistrationFile(
  file: File,
  competitions: CategoryView[],
): Promise<ReadFile> {
  let XLSX: typeof SheetJS;
  let book: SheetJS.WorkBook;
  try {
    XLSX = await import('xlsx');
    book = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  } catch {
    throw new Error(`${file.name}: no se pudo leer. Usa la plantilla de inscripción en Excel.`);
  }
  const { utils } = XLSX;
  const sheetOf = (name: string): Sheet | null => {
    const cells = book.Sheets[name] as SheetJS.WorkSheet | undefined;
    if (!cells) return null;
    const ref = cells['!ref'];
    const end = ref === undefined ? { r: -1, c: -1 } : utils.decode_range(ref).e;
    return {
      rows: end.r + 1,
      columns: end.c + 1,
      at: (row, column) =>
        (cells[utils.encode_cell({ r: row, c: column })] as SheetJS.CellObject | undefined)?.v,
    };
  };

  const players = sheetOf(PLAYERS_SHEET);
  if (!players) {
    throw new Error(
      `${file.name}: no tiene la hoja «Jugadores». Usa la plantilla de inscripción del torneo.`,
    );
  }
  const problems: string[] = [];
  const read = readPlayers(players, sheetOf(LEAGUES_SHEET), problems);
  const unknownBlocks: string[] = [];
  const entries = ENTRY_SHEETS.flatMap((kind) => {
    const sheet = sheetOf(kind);
    if (!sheet) return [];
    const played = competitions.filter((entry) => entrySheetOf(entry.modality) === kind);
    return readBlocks(kind, sheet, played, problems, unknownBlocks);
  });
  return { sheet: { name: file.name, players: read, entries }, problems, unknownBlocks };
}

/** The players of "Jugadores": each row with a name or a document. */
function readPlayers(sheet: Sheet, leagues: Sheet | null, problems: string[]): SheetPlayer[] {
  // Columns found by their header (the template's order if one is missing).
  const columnOf = (header: string, fallback: number) => {
    for (let column = 0; column < sheet.columns; column += 1) {
      if (headerKey(sheet.at(0, column)) === header) return column;
    }
    return fallback;
  };
  const columns = {
    ref: columnOf('NUMERO', 0),
    document: columnOf('DOCUMENTO', 1),
    name: columnOf('NOMBRE', 2),
    league: columnOf('LIGA', 3),
    code: columnOf('CODIGO', 4),
    gender: columnOf('GENERO', 5),
    ranking: columnOf('RK_POINTS', 6),
    category: columnOf('CATEGORIA PROPIA', 7),
  };
  // A league's code from "Ligas", when the sheet's formula has no value.
  const codes = new Map<string, string>();
  for (let row = 1; leagues && row < leagues.rows; row += 1) {
    const code = text(leagues.at(row, 1));
    if (code !== '') codes.set(nameKey(text(leagues.at(row, 0))), code);
  }

  const result: SheetPlayer[] = [];
  for (let row = 1; row < sheet.rows; row += 1) {
    const value = (column: number) => text(sheet.at(row, column));
    const name = value(columns.name);
    const document = value(columns.document);
    if (name === '' && document === '') continue;
    const ref = numberIn(sheet.at(row, columns.ref));
    const where = `Jugadores, fila ${String(row + 1)}`;
    if (ref === null || Number.isNaN(ref)) {
      problems.push(`${where}: falta el NÚMERO de ${name || 'este jugador'} (un número entero).`);
      continue;
    }
    const rankingText = value(columns.ranking);
    const ranking = rankingText === '' ? null : Number(rankingText);
    if (ranking !== null && (!Number.isInteger(ranking) || ranking < 0)) {
      problems.push(`${where}: RK_POINTS es un número entero (dice «${rankingText}»).`);
      continue;
    }
    const league = value(columns.league);
    const code = value(columns.code) || codes.get(nameKey(league)) || '';
    result.push({
      ref,
      row: row + 1,
      document: document || null,
      name,
      league,
      code: code || null,
      gender: value(columns.gender) || null,
      ranking,
      category: value(columns.category) || null,
    });
  }
  return result;
}

/** A block's title of any competition ("DOBLES …", "U-11 MASCULINO EQUIPO 1"), played or not. */
const LOOKS_LIKE_BLOCK = /^(INDIVIDUAL|DOBLES) |EQUIPO \d+$/;

/** The entries of a modality sheet: one per player (Individual), pair or team. */
function readBlocks(
  kind: EntrySheet,
  sheet: Sheet,
  competitions: CategoryView[],
  problems: string[],
  unknownBlocks: string[],
): SheetEntry[] {
  const byTitle = new Map(
    competitions.flatMap((entry) => blockTitles(entry).map((title) => [title, entry] as const)),
  );
  const slots = blockSlots(kind);
  const entries: SheetEntry[] = [];
  for (let row = 0; row < sheet.rows; row += 1) {
    for (let column = 0; column < sheet.columns; column += 1) {
      const title = text(sheet.at(row, column)).toLocaleUpperCase('es');
      const competition = byTitle.get(title);
      if (!competition) {
        if (LOOKS_LIKE_BLOCK.test(title)) unknownBlocks.push(title);
        continue;
      }
      // The number in each cell of the block that takes a player.
      const numbers = slots.map((slot) => {
        const at = row + slot.offset;
        const value = sheet.at(at, column + slot.column);
        const ref = numberIn(value);
        if (ref !== null && Number.isNaN(ref)) {
          problems.push(
            `${title}, ${slot.label}: «${text(value)}» no es un jugador de la hoja Jugadores (elígelo de la lista).`,
          );
          return null;
        }
        return ref;
      });
      entries.push(...blockEntries(kind, competition.name, title, slots, numbers));
    }
  }
  return entries;
}

/** Which entry a block's cell goes to, and where it is: each one alone, its pair or the team. */
function groupOf(kind: EntrySheet, title: string, slot: Slot): [string, string] {
  if (kind === 'Individual') return [slot.label, `${title}, fila ${slot.label}`];
  if (kind === 'Equipos') return ['team', title];
  const pair = slot.label.charAt(0);
  return [pair, `${title}, pareja ${pair}`];
}

/** A block's numbers as entries: each one alone, by pairs (A1 + A2…) or the whole team. */
function blockEntries(
  kind: EntrySheet,
  competition: string,
  title: string,
  slots: Slot[],
  numbers: (number | null)[],
): SheetEntry[] {
  const groups = new Map<string, { refs: number[]; where: string }>();
  slots.forEach((slot, index) => {
    const ref = numbers.at(index);
    if (ref === null || ref === undefined) return;
    const [key, where] = groupOf(kind, title, slot);
    const group = groups.get(key) ?? { refs: [], where };
    group.refs.push(ref);
    groups.set(key, group);
  });
  return [...groups.values()].map(({ refs, where }) => ({ competition, refs, where }));
}
