// What the Excel files share: the leagues offered (the usual ones plus the tournament's), the
// light-blue headers and lists to choose from. The registration template is
// registrationTemplate.ts and the participant list exportPlayers.ts. ExcelJS (MIT) writes them;
// it is loaded only when a file is downloaded.

import type * as ExcelJS from 'exceljs';
import type { Player } from '../../api/types.ts';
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

export const LIGHT_BLUE = 'FFBDD7EE';
export const BORDER_GRAY = 'FF9DB3C8';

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
export function styleHeader(sheet: ExcelJS.Worksheet, widths: number[], height = 20) {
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
export function listValidation(
  formula: string,
  error: string,
  strict = true,
): ExcelJS.DataValidation {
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
