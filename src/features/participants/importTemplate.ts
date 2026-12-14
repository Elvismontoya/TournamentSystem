// The Excel template for importing players: the sheet "Jugadores" (the one the import reads,
// so it goes first) with light-blue headers and lists to choose from (LIGA, GÉNERO, IND,
// CATEG), the sheet "Ligas" with the leagues to choose (the usual ones plus the tournament's;
// more can be added there) and the sheet "Ejemplo" with filled rows. CÓDIGO fills itself from
// the league chosen; one column per category (all of them: the same template for every
// tournament) takes an X to sign a player up for it too, besides their own. ExcelJS (MIT)
// writes it; it is loaded only when the template is downloaded.

import type * as ExcelJS from 'exceljs';
import type { Player } from '../../api/types.ts';
import { CATEGORIES } from '../../constants/catalog.ts';
import { nameKey } from './delegations.ts';

export interface League {
  name: string;
  code: string | null;
}

/** Leagues offered in every template (name and code). */
export const DEFAULT_LEAGUES: League[] = [
  { name: 'ACADEMIA TT ANTIOQUIA', code: 'ACADEMIA' },
  { name: 'AMAGÁ', code: 'AMAGÁ' },
  { name: 'ANTIOQUIA', code: 'ANT' },
  { name: 'BOGOTA', code: 'BOG' },
  { name: 'CALDAS', code: 'CAL' },
  { name: 'CASANARE', code: 'CAS' },
  { name: 'CAUCASIA', code: 'CAUCASIA' },
  { name: 'CLUB MEDELLÍN', code: 'CLUBMEDELLIN' },
  { name: 'CORDOBA', code: 'COR' },
  { name: 'CUNDINAMARCA', code: 'CUN' },
  { name: 'EAFIT', code: 'EAFIT' },
  { name: 'EL CARMEN DE VIBORAL', code: 'CARMEVIBORAL' },
  { name: 'EL RETIRO', code: 'RETIRO' },
  { name: 'EL SANTUARIO', code: 'SANTUARIO' },
  { name: 'ELITES DE ORIENTE', code: 'ELITESORIENTE' },
  { name: 'ESPARTA', code: 'ESPARTA' },
  { name: 'GUARNE', code: 'GUARNE' },
  { name: 'INDEPENDIENTE', code: 'IND' },
  { name: 'INDER ENVIGADO', code: 'ENVIGADO' },
  { name: 'INDER MEDELLÍN', code: 'INDERMEDELLIN' },
  { name: 'ITM', code: 'ITM' },
  { name: 'LA ESTRELLA', code: 'ESTRELLA' },
  { name: 'MARINILLA', code: 'MARINILLA' },
  { name: 'MEDELLÍN', code: 'MEDELLÍN' },
  { name: 'NORTE', code: 'NOR' },
  { name: 'PLAY HOME PITALITO', code: 'PITALITO' },
  { name: 'POLITECNICO JAIME ISAZA CADAVID', code: 'POLI' },
  { name: 'RIONEGRO', code: 'RIONEGRO' },
  { name: 'RISARALDA', code: 'RIS' },
  { name: 'SABANETA', code: 'SABANETA' },
  { name: 'SONSÓN', code: 'SONSÓN' },
  { name: 'SORDOS ANTIOQUIA', code: 'AUDITIVOS' },
  { name: 'TEMSA ITAGUI', code: 'TEMSAITAGUI' },
  { name: 'TOLIMA', code: 'TOL' },
  { name: 'TOPSPIN BELLO', code: 'TOPSPINBELLO' },
  { name: 'TURBO', code: 'TURBO' },
  { name: 'U.TOLIMA', code: 'UDETOLIMA' },
  { name: 'UDEA', code: 'UDEA' },
  { name: 'UNIVERSIDAD NACIONAL DE COLOMBIA', code: 'UNAL' },
  { name: 'VALLE', code: 'VAL' },
  { name: 'VETEMESA', code: 'VETEMESA' },
  { name: 'ZORROS', code: 'ZORROS' },
];

/** Columns of the federation's spreadsheet, in the template's order. */
export const HEADERS = [
  'NUMBER',
  'NOMBRE',
  'LIGA',
  'CÓDIGO',
  'GÉNERO',
  'RK_POINTS',
  'IND',
  'DB',
  'DX',
  'TEAM',
  // The player's own category (the import also reads it as CATEG); the others take an X.
  'CATEGORÍA PROPIA DEL JUGADOR',
] as const;
/** Widths (in characters), narrow: the headers wrap ("CATEGORÍA PROPIA / DEL JUGADOR"). */
const WIDTHS = [10, 30, 17, 11, 9, 12, 5, 6, 6, 7, 17];
/** Columns centered (short values: F/M, X, DF1, 101, U15). */
const CENTERED: readonly string[] = [
  'CÓDIGO',
  'GÉNERO',
  'RK_POINTS',
  'IND',
  'DB',
  'DX',
  'TEAM',
  'CATEGORÍA PROPIA DEL JUGADOR',
];
/** What each header explains (a note on its cell). */
const NOTES: Partial<Record<(typeof HEADERS)[number], string>> = {
  NUMBER: 'Nr. del jugador en el torneo (opcional: si falta, se pone el siguiente).',
  LIGA: 'Elige la liga de la lista. Si no está, agrégala en la hoja Ligas.',
  CÓDIGO: 'Se llena solo con el código de la liga elegida.',
  GÉNERO: 'F o M.',
  RK_POINTS: 'Puntos de ranking (opcional).',
  IND: 'X si juega individual.',
  DB: 'Etiqueta de la pareja de dobles (DF1, DM1…): los dos jugadores llevan la misma.',
  DX: 'Etiqueta de la pareja de mixtos (DX1…): los dos jugadores llevan la misma.',
  TEAM: 'Código del equipo: los del mismo equipo llevan el mismo.',
  'CATEGORÍA PROPIA DEL JUGADOR':
    'Su categoría por edad. Las otras en las que también juega van con X en las columnas de la derecha. Libre (integrado) no es Mayores: hombres y mujeres juntos, solo en individual.',
};

/** What a category column (an X: also plays it) explains. */
const SIGN_UP_NOTE =
  'X si también juega esta categoría (en individual), además de la suya (categoría propia). Solo una categoría igual o mayor que la suya.';
/** A category column, as wide as its title ("U11", "MAYORES"): it only holds an X. */
const signUpWidth = (header: string) => Math.max(6, header.length + 3);

/** Category columns of the example: the X signs them up for that category too. */
const EXAMPLE_SIGN_UPS = ['U21', 'MAYORES', 'LIBRE'];

/**
 * Example of each column: Vanesa and Sara play doubles (DF1), Vanesa and Martín mixed doubles
 * (DX1), the three women a team (101; Laura only that, no X in IND). Sara also plays U21, and
 * Martín Mayores and Libre.
 */
const EXAMPLE_ROWS = [
  [
    '1',
    'Vanesa Mazo Cardona',
    'AMAGÁ',
    'AMAGÁ',
    'F',
    '',
    'X',
    'DF1',
    'DX1',
    '101',
    'U19',
    '',
    '',
    '',
  ],
  [
    '2',
    'Martín Puerta Cortes',
    'AMAGÁ',
    'AMAGÁ',
    'M',
    '1500',
    'X',
    '',
    'DX1',
    '',
    'U19',
    '',
    'X',
    'X',
  ],
  [
    '3',
    'Sara Gómez Ríos',
    'AMAGÁ',
    'AMAGÁ',
    'F',
    '1200',
    'X',
    'DF1',
    '',
    '101',
    'U19',
    'X',
    '',
    '',
  ],
  [
    '4',
    'Laura Restrepo Vélez',
    'AMAGÁ',
    'AMAGÁ',
    'F',
    '1000',
    '',
    '',
    '',
    '101',
    'U19',
    '',
    '',
    '',
  ],
];

/** Rows of "Jugadores" with the lists and the CÓDIGO formula. */
const PLAYER_ROWS = 400;
const LIGHT_BLUE = 'FFBDD7EE';
/** The own category's header: a stronger blue, apart from the categories with an X. */
const OWN_CATEGORY_BLUE = 'FF9BC2E6';
const BORDER_GRAY = 'FF9DB3C8';

/**
 * A sheet of players (the template's, the example's, the downloaded list's) with `signUps`
 * category columns after the template's: narrow columns, the short ones centered, the
 * header wrapped in two lines and the own category's in a stronger blue. Call it once its
 * rows are added (the cells already there are centered too).
 */
export function stylePlayerSheet(sheet: ExcelJS.Worksheet, signUps: string[]) {
  const centered = [
    ...HEADERS.flatMap((header, index) => (CENTERED.includes(header) ? [index + 1] : [])),
    ...signUps.map((_, index) => HEADERS.length + index + 1),
  ];
  for (const column of centered) {
    sheet.getColumn(column).alignment = { vertical: 'middle', horizontal: 'center' };
  }
  styleHeader(sheet, [...WIDTHS, ...signUps.map(signUpWidth)], 32);
  sheet.getCell(1, HEADERS.length).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: OWN_CATEGORY_BLUE },
  };
}

/**
 * The template's leagues: the usual ones and the tournament's, each once (compared ignoring
 * case and accents; the usual spelling wins, the tournament's code wins), alphabetically.
 */
export function templateLeagues(
  players: Pick<Player, 'delegation' | 'delegationCode'>[],
): League[] {
  const leagues = new Map<string, League>(
    DEFAULT_LEAGUES.map((league) => [nameKey(league.name), { ...league }]),
  );
  for (const player of players) {
    const key = nameKey(player.delegation);
    if (key === '') continue;
    const known = leagues.get(key);
    if (!known) {
      leagues.set(key, { name: player.delegation.trim(), code: player.delegationCode });
    } else if (player.delegationCode !== null) {
      known.code = player.delegationCode;
    }
  }
  return [...leagues.values()].toSorted((a, b) =>
    a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }),
  );
}

/**
 * Light-blue, bold header row, frozen, with the columns' widths; a long title wraps (`height`:
 * the row's, in points: 32 fits two lines).
 */
function styleHeader(sheet: ExcelJS.Worksheet, widths: number[], height = 20) {
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  widths.forEach((width, index) => {
    sheet.getColumn(index + 1).width = width;
  });
  const header = sheet.getRow(1);
  header.height = height;
  header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FF1F3864' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: LIGHT_BLUE } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: BORDER_GRAY } },
      bottom: { style: 'thin', color: { argb: BORDER_GRAY } },
      left: { style: 'thin', color: { argb: BORDER_GRAY } },
      right: { style: 'thin', color: { argb: BORDER_GRAY } },
    };
  });
}

/** A strict list: only its values can be written (with a message saying what to do). */
function listValidation(formula: string, error: string, strict = true): ExcelJS.DataValidation {
  return {
    type: 'list',
    allowBlank: true,
    formulae: [formula],
    showErrorMessage: true,
    errorStyle: strict ? 'stop' : 'warning',
    errorTitle: 'Valor no válido',
    error,
  };
}

/** A new workbook (ExcelJS is loaded only now: it is a large library). */
export async function newWorkbook(): Promise<ExcelJS.Workbook> {
  const mod: typeof ExcelJS & { default?: typeof ExcelJS } = await import('exceljs');
  const { Workbook } = mod.default ?? mod;
  return new Workbook();
}

/** Downloads a workbook as an .xlsx file. */
export async function saveWorkbook(book: ExcelJS.Workbook, fileName: string) {
  const buffer = await book.xlsx.writeBuffer();
  const url = URL.createObjectURL(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

/** Downloads the template, with the given leagues and every category. */
export async function downloadTemplate(leagues: League[]) {
  const book = await newWorkbook();
  // Excel computes CÓDIGO (the formulas) when the file is opened.
  book.calcProperties.fullCalcOnLoad = true;

  // One column per category of the catalog (the same template for every tournament): an X
  // signs the player up for it too. Titled with the category's name, as the import finds them
  // (U13, MAYORES…); the import ignores (with a notice) the ones the tournament doesn't play.
  const categories = CATEGORIES.map((item) => item.name);
  const signUps = categories.map((name) => name.toLocaleUpperCase('es'));
  const players = book.addWorksheet('Jugadores');
  players.addRow([...HEADERS, ...signUps]);
  HEADERS.forEach((header, index) => {
    const note = NOTES[header];
    if (note) players.getCell(1, index + 1).note = note;
  });
  signUps.forEach((_, index) => {
    players.getCell(1, HEADERS.length + index + 1).note = SIGN_UP_NOTE;
  });

  // The leagues listed in "Ligas" (also the ones added below the last one).
  const leagueList = 'OFFSET(Ligas!$A$2,0,0,MAX(1,COUNTA(Ligas!$A:$A)-1),1)';
  const league = listValidation(
    leagueList,
    'Elige la liga de la lista. Si no está, agrégala en la hoja Ligas.',
  );
  const gender = listValidation('"F,M"', 'Escribe F o M.');
  const individual = listValidation('"X"', 'Escribe X si juega individual (o déjalo vacío).');
  const signUp = listValidation(
    '"X"',
    'Escribe X si también juega esta categoría (o déjalo vacío).',
  );
  const category = listValidation(
    `"${categories.join(',')}"`,
    `La categoría propia del jugador: ${categories.join(', ')}.`,
    false,
  );
  for (let row = 2; row <= PLAYER_ROWS + 1; row += 1) {
    players.getCell(`C${String(row)}`).dataValidation = league;
    players.getCell(`D${String(row)}`).value = {
      formula: `IFERROR(VLOOKUP(C${String(row)},Ligas!$A:$B,2,FALSE),"")`,
    };
    players.getCell(`E${String(row)}`).dataValidation = gender;
    players.getCell(`G${String(row)}`).dataValidation = individual;
    players.getCell(`K${String(row)}`).dataValidation = category;
    signUps.forEach((_, index) => {
      players.getCell(row, HEADERS.length + index + 1).dataValidation = signUp;
    });
  }
  // Once its cells exist: the short columns centered.
  stylePlayerSheet(players, signUps);

  const leagueSheet = book.addWorksheet('Ligas');
  leagueSheet.addRow(['LIGA', 'CÓDIGO']);
  for (const entry of leagues) leagueSheet.addRow([entry.name, entry.code ?? '']);
  styleHeader(leagueSheet, [40, 18]);
  const tip = leagueSheet.getCell('D1');
  tip.value = 'Agrega al final las ligas que falten (nombre y código).';
  tip.font = { italic: true, color: { argb: 'FF595959' } };

  const example = book.addWorksheet('Ejemplo');
  example.addRow([...HEADERS, ...EXAMPLE_SIGN_UPS]);
  // Numbers as numbers (no "number stored as text" warning).
  for (const row of EXAMPLE_ROWS) {
    example.addRow(row.map((value) => (/^\d+$/.test(value) ? Number(value) : value)));
  }
  stylePlayerSheet(example, EXAMPLE_SIGN_UPS);

  await saveWorkbook(book, 'plantilla-inscripciones.xlsx');
}
