// The registration template of one tournament (one file per league; several can be imported):
// "Guía" (the steps to fill it in), "Ligas" (the leagues to choose), "Jugadores" (each player once, with a number of this file)
// and one sheet per modality played (Individual, Equipos, Dobles — mixed doubles go in Dobles)
// laid out as the federation's sheets: a block per competition ("INDIVIDUAL MASCULINO U-11"),
// or per team ("U-11 MASCULINO EQUIPO 1"), whose cells take a player chosen from the list
// ("8-SANCHEZ Matias") or their number. In Dobles each row is a pair: A1 | player | - | A2 |
// player. The blocks are found by their title, so the reader uses the same titles and cells as
// this file: `blockTitles` and `blockSlots`. ExcelJS (MIT) writes it; it is loaded only when
// the template is downloaded.

import type * as ExcelJS from 'exceljs';
import { type CategoryView, type PlayedModality, TEAM_MODALITY } from '../../api/types.ts';
import { CATEGORIES, FREE_CATEGORY } from '../../constants/catalog.ts';
import {
  BORDER_GRAY,
  type League,
  listValidation,
  newWorkbook,
  saveWorkbook,
  styleHeader,
} from './importTemplate.ts';

export const GUIDE_SHEET = 'Guía';
export const LEAGUES_SHEET = 'Ligas';
export const PLAYERS_SHEET = 'Jugadores';
/** Rows of "Jugadores" (numbered 1 to 400). */
export const PLAYER_ROWS = 400;
/** Columns of "Jugadores", in order (the hidden list of the dropdowns goes after them). */
export const PLAYER_COLUMNS = [
  'NÚMERO',
  'DOCUMENTO',
  'NOMBRE',
  'LIGA',
  'CÓDIGO',
  'GÉNERO',
  'RK_POINTS',
  'CATEGORÍA PROPIA',
] as const;
const PLAYER_WIDTHS = [10, 16, 32, 26, 14, 9, 11, 13];
const PLAYER_NOTES: Partial<Record<(typeof PLAYER_COLUMNS)[number], string>> = {
  NÚMERO:
    'Número del jugador en esta planilla: con él lo inscribes en las hojas Individual, Equipos y Dobles.',
  DOCUMENTO: 'Documento de identidad: evita que un jugador quede inscrito dos veces.',
  LIGA: 'Elige la liga de la lista. Si no está, agrégala en la hoja Ligas.',
  CÓDIGO: 'Se llena solo con el código de la liga elegida.',
  GÉNERO: 'F o M.',
  RK_POINTS: 'Puntos de ranking (opcional).',
  'CATEGORÍA PROPIA':
    'Su categoría por edad. Puede jugar categorías mayores que la suya en las hojas de modalidades.',
};

/** The modality sheets, in the template's order. */
export const ENTRY_SHEETS = ['Individual', 'Equipos', 'Dobles'] as const;
export type EntrySheet = (typeof ENTRY_SHEETS)[number];

export function entrySheetOf(modality: PlayedModality): EntrySheet {
  if (modality === 'Individual') return 'Individual';
  return modality === TEAM_MODALITY ? 'Equipos' : 'Dobles';
}

/** Players per Individual block, pairs per doubles block, teams (of up to 4) per team block. */
export const INDIVIDUAL_ROWS = 20;
export const PAIRS = 6;
export const TEAMS = 2;
export const TEAM_PLAYERS = 4;

/** "U11" → "U-11", "Mayores" → "MAYORES": a category as the titles write it. */
const titleCategory = (category: string) =>
  category.toLocaleUpperCase('es').replace(/^U(\d)/, 'U-$1');

/**
 * A block's title, as the federation writes them: "INDIVIDUAL FEMENINO U-15", "DOBLES
 * MASCULINO U-11", "DOBLES MIXTOS U-13", without a division when it is mixed ("INDIVIDUAL
 * LIBRE"); a team's block, one per team: "U-11 MASCULINO EQUIPO 1". The reader finds the
 * blocks by it.
 */
export function blockTitle(
  competition: Pick<CategoryView, 'modality' | 'category' | 'division'>,
  team = 0,
): string {
  const category = titleCategory(competition.category);
  const division = competition.division.toUpperCase();
  if (competition.modality === TEAM_MODALITY) {
    return `${category} ${division} EQUIPO ${String(team + 1)}`;
  }
  if (competition.modality === 'Dobles mixtos') return `DOBLES MIXTOS ${category}`;
  const modality = competition.modality.toUpperCase();
  return competition.division === 'Mixto'
    ? `${modality} ${category}`
    : `${modality} ${division} ${category}`;
}

/** The titles of a competition's blocks: one per team in Equipos, else one. */
export function blockTitles(
  competition: Pick<CategoryView, 'modality' | 'category' | 'division'>,
): string[] {
  const count = competition.modality === TEAM_MODALITY ? TEAMS : 1;
  return Array.from({ length: count }, (_, team) => blockTitle(competition, team));
}

/**
 * A cell of a block that takes a player: `offset` rows below the title and `column` columns
 * right of the block's first one, and its `label` ("7", "B2"). In doubles a pair is one row:
 * A1 and A2, B1 and B2…; in Equipos a block is one team.
 */
export interface Slot {
  offset: number;
  column: number;
  label: string;
}

/** Where each player goes in a block (the title is row 0). */
export function blockSlots(sheet: EntrySheet): Slot[] {
  if (sheet === 'Dobles') {
    // No hint row: A1 | player | - | A2 | player, one row per pair.
    return Array.from({ length: PAIRS }, (_, pair) => {
      const letter = String.fromCodePoint(65 + pair);
      return [
        { offset: 1 + pair, column: 1, label: `${letter}1` },
        { offset: 1 + pair, column: 4, label: `${letter}2` },
      ];
    }).flat();
  }
  // Below the hint row: the players of Individual, or of one team.
  const rows = sheet === 'Individual' ? INDIVIDUAL_ROWS : TEAM_PLAYERS;
  return Array.from({ length: rows }, (_, index) => ({
    offset: 2 + index,
    column: 1,
    label: String(index + 1),
  }));
}

/**
 * A block's columns (widths, in characters): the row's number and the player (chosen from the
 * list: "8-SANCHEZ Matias"); a doubles block: A1, player, "-", A2, player.
 */
const BLOCK_WIDTHS: Record<EntrySheet, number[]> = {
  Individual: [6, 32],
  Equipos: [6, 32],
  Dobles: [5, 28, 3, 5, 28],
};
/**
 * Blank column between two blocks side by side, and blank rows between two rows of blocks
 * (none between teams: they are stacked).
 */
const BLOCK_GAP = 1;
const ROW_GAPS: Record<EntrySheet, number> = { Individual: 2, Dobles: 2, Equipos: 0 };
/** Individual: blocks side by side before the next row of blocks. */
const BLOCKS_ACROSS = 4;
/** The first block's title row (row 1 is the sheet's heading, row 2 what to do). */
const FIRST_ROW = 4;

/** A block: its competition and its title (a team's, in Equipos). */
interface Block {
  competition: CategoryView;
  title: string;
}

/** The row's number in yellow, the player in green (blue, bold), as the federation's sheets. */
const NUMBER_FILL = 'FFFFFF99';
const PLAYER_FILL = 'FFCCFFCC';
const PLAYER_BLUE = 'FF0000FF';

/** A title's colour: men's blue (cyan in Individual and Equipos), women's pink, mixed lilac. */
function titleFill(kind: EntrySheet, division: CategoryView['division']): string {
  if (division === 'Femenino') return 'FFFF99CC';
  if (division === 'Mixto') return 'FFB4A7D6';
  return kind === 'Dobles' ? 'FF5B9BD5' : 'FF00FFFF';
}

const divisionOrder = (competition: CategoryView) =>
  ['Masculino', 'Femenino', 'Mixto'].indexOf(competition.division);
const categoryOrder = (competition: CategoryView) =>
  CATEGORIES.findIndex((item) => item.name === competition.category);

/**
 * A sheet's blocks in rows (a missing block: null, its place left empty). Individual: by
 * category and division (U-11 masculino, U-11 femenino, U-13…), four per row. Dobles: one row
 * per modality and division (doubles before mixed), its categories side by side. Equipos: men's
 * teams in one column, women's in the next, each category's teams stacked.
 */
function blockRows(kind: EntrySheet, competitions: CategoryView[]): (Block | null)[][] {
  const block = (competition: CategoryView): Block => ({
    competition,
    title: blockTitle(competition),
  });
  if (kind === 'Individual') {
    const sorted = competitions
      .toSorted(
        (a, b) => categoryOrder(a) - categoryOrder(b) || divisionOrder(a) - divisionOrder(b),
      )
      .map(block);
    return Array.from({ length: Math.ceil(sorted.length / BLOCKS_ACROSS) }, (_, index) =>
      sorted.slice(index * BLOCKS_ACROSS, (index + 1) * BLOCKS_ACROSS),
    );
  }
  if (kind === 'Equipos') {
    const divisions = [...new Set(competitions.map((entry) => entry.division))].toSorted(
      (a, b) => ['Masculino', 'Femenino'].indexOf(a) - ['Masculino', 'Femenino'].indexOf(b),
    );
    const categories = [...new Set(competitions.map((entry) => entry.category))].toSorted(
      (a, b) =>
        CATEGORIES.findIndex((item) => item.name === a) -
        CATEGORIES.findIndex((item) => item.name === b),
    );
    return categories.flatMap((category) =>
      Array.from({ length: TEAMS }, (_, team) =>
        divisions.map((division) => {
          const competition = competitions.find(
            (entry) => entry.category === category && entry.division === division,
          );
          return competition ? { competition, title: blockTitle(competition, team) } : null;
        }),
      ),
    );
  }
  const sorted = competitions.toSorted(
    (a, b) =>
      Number(a.modality === 'Dobles mixtos') - Number(b.modality === 'Dobles mixtos') ||
      divisionOrder(a) - divisionOrder(b) ||
      categoryOrder(a) - categoryOrder(b),
  );
  const result = new Map<string, Block[]>();
  for (const competition of sorted) {
    const key = `${competition.modality}|${competition.division}`;
    result.set(key, [...(result.get(key) ?? []), block(competition)]);
  }
  return [...result.values()];
}

const thin = { style: 'thin', color: { argb: BORDER_GRAY } } as const;
const box = { top: thin, bottom: thin, left: thin, right: thin };
const solid = (argb: string): ExcelJS.Fill => ({
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb },
});
const centered = { vertical: 'middle', horizontal: 'center' } as const;

/** The list of the dropdowns: "7-NAME" of each player with a name (hidden column I). */
const PICK_LIST = `OFFSET(${PLAYERS_SHEET}!$I$1,1,0,MAX(1,COUNTA(${PLAYERS_SHEET}!$C:$C)-1),1)`;
/** The number can be typed or chosen: the list warns nothing. */
const pickValidation: ExcelJS.DataValidation = {
  type: 'list',
  allowBlank: true,
  formulae: [PICK_LIST],
  showErrorMessage: false,
};

/**
 * Gives a whole range (e.g. "B5:B44") one validation. Not cell by cell: ExcelJS joins those
 * into ranges sorting the cells as text (B10 before B5), and writes ranges that overlap.
 */
function validate(sheet: ExcelJS.Worksheet, range: string, validation: ExcelJS.DataValidation) {
  const { dataValidations } = sheet as ExcelJS.Worksheet & {
    dataValidations: { add: (range: string, validation: ExcelJS.DataValidation) => void };
  };
  dataValidations.add(range, validation);
}

/** The ranges of a column's consecutive rows ([5, 6, 7, 9] in B → "B5:B7", "B9:B9"). */
function columnRanges(sheet: ExcelJS.Worksheet, column: number, rows: number[]): string[] {
  const ranges: string[] = [];
  let start = rows.at(0);
  rows.forEach((row, index) => {
    const next = rows.at(index + 1);
    if (start !== undefined && next !== row + 1) {
      ranges.push(`${sheet.getCell(start, column).address}:${sheet.getCell(row, column).address}`);
      start = next;
    }
  });
  return ranges;
}

/** A label cell of a block ("A1", "3"): centered, boxed; grey unless filled. */
function labelCell(
  sheet: ExcelJS.Worksheet,
  row: number,
  column: number,
  value: string,
  fill?: string,
) {
  const cell = sheet.getCell(row, column);
  cell.value = value;
  cell.alignment = centered;
  cell.border = box;
  if (fill) {
    cell.fill = solid(fill);
    cell.font = { bold: true };
  } else {
    cell.font = { color: { argb: 'FF595959' } };
  }
}

/** One block (a competition, or one of its teams), its title at (`row`, `column`). */
function writeBlock(
  sheet: ExcelJS.Worksheet,
  kind: EntrySheet,
  block: Block,
  row: number,
  column: number,
) {
  const width = BLOCK_WIDTHS[kind].length;
  sheet.mergeCells(row, column, row, column + width - 1);
  const title = sheet.getCell(row, column);
  title.value = block.title;
  title.font = { bold: true, color: { argb: 'FF000000' } };
  title.fill = solid(titleFill(kind, block.competition.division));
  title.alignment = centered;
  title.border = box;

  const slots = blockSlots(kind);
  if (kind === 'Dobles') {
    for (const slot of slots) {
      const at = row + slot.offset;
      labelCell(sheet, at, column + slot.column - 1, slot.label);
      sheet.getCell(at, column + slot.column).border = box;
      if (slot.column === 1) labelCell(sheet, at, column + 2, '-');
    }
  } else {
    // What to do, below the title.
    sheet.mergeCells(row + 1, column, row + 1, column + width - 1);
    const hint = sheet.getCell(row + 1, column);
    hint.value = '(Selecciona los jugadores en la celda)';
    hint.font = { italic: true, size: 9, color: { argb: 'FF595959' } };
    hint.alignment = centered;
    hint.border = box;
    for (const slot of slots) {
      const at = row + slot.offset;
      labelCell(sheet, at, column, slot.label, NUMBER_FILL);
      const player = sheet.getCell(at, column + 1);
      player.fill = solid(PLAYER_FILL);
      player.font = { bold: true, color: { argb: PLAYER_BLUE } };
      player.border = box;
    }
  }
  // The dropdown on every cell that takes a player (whole ranges, column by column).
  for (const offset of new Set(slots.map((slot) => slot.column))) {
    const rows = slots.filter((slot) => slot.column === offset).map((slot) => row + slot.offset);
    for (const range of columnRanges(sheet, column + offset, rows)) {
      validate(sheet, range, pickValidation);
    }
  }
}

/** Rows a block takes (title and its rows). */
function blockHeight(kind: EntrySheet): number {
  return Math.max(...blockSlots(kind).map((slot) => slot.offset)) + 1;
}

const SHEET_HEADINGS: Record<EntrySheet, string> = {
  Individual: 'INSCRIPCIÓN PARA INDIVIDUAL',
  Dobles: 'INSCRIPCIÓN PARA DOBLES',
  Equipos: 'INSCRIPCIÓN PARA EQUIPOS',
};
const ENTRY_TIPS: Record<EntrySheet, string> = {
  Individual:
    'Elige cada jugador de la lista de su celda (o escribe su número de la hoja Jugadores).',
  Dobles:
    'Elige cada jugador de la lista (o escribe su número de la hoja Jugadores). Cada fila es una pareja: A1 y A2 juegan juntos.',
  Equipos:
    'Elige cada jugador de la lista (o escribe su número). Hasta 4 jugadores por equipo; un jugador juega equipos en una sola categoría.',
};

function writeEntrySheet(book: ExcelJS.Workbook, kind: EntrySheet, competitions: CategoryView[]) {
  const sheet = book.addWorksheet(kind, { views: [{ showGridLines: false }] });
  const widths = BLOCK_WIDTHS[kind];
  const rows = blockRows(kind, competitions);
  const across = Math.max(...rows.map((blocks) => blocks.length));
  for (let index = 0; index < across; index += 1) {
    const first = 1 + index * (widths.length + BLOCK_GAP);
    widths.forEach((width, offset) => {
      sheet.getColumn(first + offset).width = width;
    });
    if (index < across - 1) sheet.getColumn(first + widths.length).width = 4;
  }
  const heading = sheet.getCell(1, 2);
  heading.value = SHEET_HEADINGS[kind];
  heading.font = { bold: true, size: 12 };
  const tip = sheet.getCell(2, 2);
  tip.value = ENTRY_TIPS[kind];
  tip.font = { italic: true, color: { argb: 'FF595959' } };

  const height = blockHeight(kind);
  rows.forEach((blocks, rowIndex) => {
    const row = FIRST_ROW + rowIndex * (height + ROW_GAPS[kind]);
    blocks.forEach((block, index) => {
      if (block) writeBlock(sheet, kind, block, row, 1 + index * (widths.length + BLOCK_GAP));
    });
  });
}

function writePlayersSheet(book: ExcelJS.Workbook) {
  const sheet = book.addWorksheet(PLAYERS_SHEET);
  sheet.addRow([...PLAYER_COLUMNS]);
  PLAYER_COLUMNS.forEach((header, index) => {
    const note = PLAYER_NOTES[header];
    if (note) sheet.getCell(1, index + 1).note = note;
  });

  const league = listValidation(
    `OFFSET(${LEAGUES_SHEET}!$A$2,0,0,MAX(1,COUNTA(${LEAGUES_SHEET}!$A:$A)-1),1)`,
    'Elige la liga de la lista. Si no está, agrégala en la hoja Ligas.',
  );
  const gender = listValidation('"F,M"', 'Escribe F o M.');
  // Libre is no age: an adult's own category is Mayores.
  const ages = CATEGORIES.map((item) => item.name).filter((name) => name !== FREE_CATEGORY);
  const category = listValidation(
    `"${ages.join(',')}"`,
    `La categoría propia del jugador: ${ages.join(', ')}.`,
    false,
  );
  for (let row = 2; row <= PLAYER_ROWS + 1; row += 1) {
    const at = String(row);
    sheet.getCell(`A${at}`).value = row - 1;
    // The document as text: its leading zeros stay.
    sheet.getCell(`B${at}`).numFmt = '@';
    sheet.getCell(`E${at}`).value = {
      formula: `IFERROR(VLOOKUP(D${at},${LEAGUES_SHEET}!$A:$B,2,FALSE),"")`,
    };
    sheet.getCell(`I${at}`).value = { formula: `IF(C${at}="","",A${at}&"-"&C${at})` };
  }
  const last = String(PLAYER_ROWS + 1);
  validate(sheet, `D2:D${last}`, league);
  validate(sheet, `F2:F${last}`, gender);
  validate(sheet, `H2:H${last}`, category);
  // The list starts below this cell (hidden column).
  sheet.getCell('I1').value = 'LISTA';
  for (const column of [1, 5, 6, 7, 8]) {
    sheet.getColumn(column).alignment = { vertical: 'middle', horizontal: 'center' };
  }
  styleHeader(sheet, PLAYER_WIDTHS);
  // The dropdowns' list, hidden.
  sheet.getColumn(PLAYER_COLUMNS.length + 1).hidden = true;
}

function writeLeaguesSheet(book: ExcelJS.Workbook, leagues: League[]) {
  const sheet = book.addWorksheet(LEAGUES_SHEET);
  sheet.addRow(['LIGA', 'CÓDIGO']);
  for (const entry of leagues) sheet.addRow([entry.name, entry.code ?? '']);
  styleHeader(sheet, [40, 18]);
  const tip = sheet.getCell('D1');
  tip.value = 'Agrega al final las ligas que falten (nombre y código).';
  tip.font = { italic: true, color: { argb: 'FF595959' } };
}

/** A link to another sheet of the file (its first cell). */
const sheetLink = (name: string) => ({ text: `Ir a la hoja ${name}`, hyperlink: `#'${name}'!A1` });

/**
 * "Guía", the first sheet: the steps to fill the file in, in order (check the leagues, write
 * the players once, put them in the modalities played), each with a link to its sheet.
 */
function writeGuideSheet(book: ExcelJS.Workbook, tournament: string, kinds: EntrySheet[]) {
  const sheet = book.addWorksheet(GUIDE_SHEET, { views: [{ showGridLines: false }] });
  sheet.getColumn(1).width = 3;
  sheet.getColumn(2).width = 9;
  sheet.getColumn(3).width = 96;

  const heading = sheet.getCell('B2');
  heading.value = 'CÓMO LLENAR ESTA PLANILLA DE INSCRIPCIÓN';
  heading.font = { bold: true, size: 14, color: { argb: 'FF0B2F73' } };
  const subtitle = sheet.getCell('B3');
  subtitle.value = tournament
    ? `${tournament}. Sigue estos pasos en orden; las hojas están abajo, en las pestañas.`
    : 'Sigue estos pasos en orden; las hojas están abajo, en las pestañas.';
  subtitle.font = { italic: true, color: { argb: 'FF595959' } };

  const entrySheets = kinds.join(', ').replace(/, ([^,]*)$/, ' y $1');
  const steps: { title: string; lines: string[]; links: string[] }[] = [
    {
      title: 'Revisa las ligas',
      lines: [
        `En la hoja ${LEAGUES_SHEET} busca tu liga en la lista.`,
        'Si no está, agrégala al final con su nombre y su código.',
      ],
      links: [LEAGUES_SHEET],
    },
    {
      title: 'Inscribe los jugadores',
      lines: [
        `En la hoja ${PLAYERS_SHEET} escribe cada jugador una sola vez, en su fila: documento, nombre, liga (de la lista), género (F o M), puntos de ranking (opcional) y su categoría propia por edad.`,
        'El número de la fila es el número del jugador en esta planilla: con él lo inscribes en las modalidades. El código de la liga se llena solo.',
      ],
      links: [PLAYERS_SHEET],
    },
    {
      title: 'Inscribe los jugadores en las modalidades',
      lines: [
        kinds.length === 1
          ? `En la hoja ${entrySheets} pon cada jugador en el bloque de la competencia que juega.`
          : `En las hojas ${entrySheets} (las modalidades que se juegan) pon cada jugador en el bloque de la competencia que juega.`,
        ...kinds.map((kind) => `${kind}: ${ENTRY_TIPS[kind]}`),
      ],
      links: kinds,
    },
  ];

  let row = 5;
  steps.forEach((step, index) => {
    const first = row;
    const title = sheet.getCell(row, 3);
    title.value = step.title;
    title.font = { bold: true, size: 12, color: { argb: 'FF0B2F73' } };
    row += 1;
    for (const line of step.lines) {
      const cell = sheet.getCell(row, 3);
      cell.value = line;
      cell.alignment = { wrapText: true, vertical: 'top' };
      // About 95 characters a line in the column.
      sheet.getRow(row).height = Math.max(1, Math.ceil(line.length / 95)) * 15;
      row += 1;
    }
    for (const name of step.links) {
      const cell = sheet.getCell(row, 3);
      cell.value = sheetLink(name);
      cell.font = { underline: true, color: { argb: 'FF1652C4' } };
      row += 1;
    }
    // The step's number, big, beside its lines.
    sheet.mergeCells(first, 2, row - 1, 2);
    const number = sheet.getCell(first, 2);
    number.value = index + 1;
    number.font = { bold: true, size: 20, color: { argb: 'FFFFFFFF' } };
    number.fill = solid('FF1652C4');
    number.alignment = { vertical: 'top', horizontal: 'center' };
    row += 1;
  });
  const done = sheet.getCell(row, 3);
  done.value = 'Al terminar, guarda el archivo y envíalo al organizador del torneo.';
  done.font = { bold: true };
}

/** "Copa Antioquia 2027" → "copa-antioquia-2027" (for the file's name). */
function fileSlug(name: string): string {
  return name
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-|-$/g, '');
}

/** Downloads the tournament's registration template: its leagues and its competitions. */
export async function downloadRegistrationTemplate(
  tournament: string,
  competitions: CategoryView[],
  leagues: League[],
) {
  const book = await newWorkbook();
  // Excel computes the formulas (codes, names) when the file is opened.
  book.calcProperties.fullCalcOnLoad = true;

  // The modality sheets of the modalities played, each with its competitions.
  const entrySheets = ENTRY_SHEETS.map(
    (kind) =>
      [
        kind,
        competitions.filter((competition) => entrySheetOf(competition.modality) === kind),
      ] as const,
  ).filter(([, played]) => played.length > 0);

  writeGuideSheet(
    book,
    tournament,
    entrySheets.map(([kind]) => kind),
  );
  writeLeaguesSheet(book, leagues);
  writePlayersSheet(book);
  for (const [kind, played] of entrySheets) writeEntrySheet(book, kind, played);
  // It opens on "Guía", the steps to follow.
  book.views = [
    { x: 0, y: 0, width: 20000, height: 12000, firstSheet: 0, activeTab: 0, visibility: 'visible' },
  ];

  const slug = fileSlug(tournament);
  await saveWorkbook(book, `inscripciones${slug ? `-${slug}` : ''}.xlsx`);
}
