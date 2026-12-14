// Values of the tournament's settings form (creation wizard and Configuración): defaults,
// current values, client-side checks and conversion to the API body. The fields are in
// settingsForm.tsx.

import type {
  Division,
  Scoring,
  SettingsUpdate,
  TeamSystem,
  TournamentView,
} from '../../api/types.ts';
import { FORMATS, MODALITIES, SPORTS, type CatalogItem } from '../../constants/catalog.ts';
/** Form values: numbers typed by hand stay as text until saving. */
export interface SettingsFormValues {
  name: string;
  sport: string;
  format: string;
  modalities: string[];
  categories: string[];
  divisions: Division[];
  startDate: string;
  endDate: string;
  location: string;
  tables: string;
  defaultGroupSize: string;
  qualifiersPerGroup: number;
  seeded: boolean;
  scoring: Scoring;
  setsPerMatch: number;
  knockoutSetsPerMatch: number;
  gamePoints: string;
  winMargin: string;
  thirdPlaceMatch: boolean;
  pointsWin: string;
  pointsLoss: string;
  pointsWalkover: string;
  /** How team encounters are played (Equipos). */
  teamSystem: TeamSystem;
}

export type SetValue = <K extends keyof SettingsFormValues>(
  key: K,
  value: SettingsFormValues[K],
) => void;

/** What can't change any more (Configuración) and the limits of the numbers. */
export interface FormLimits {
  minGroupSize: number;
  maxGroupSize: number;
  /** Results entered: sets per match, scoring, points per set and margin are fixed. */
  rulesLocked: boolean;
  /** Knockout results entered: knockout sets and qualifiers are fixed. */
  knockoutRulesLocked: boolean;
  thirdPlaceLocked: boolean;
  /** A team competition has its groups drawn: the team system is fixed. */
  teamSystemLocked: boolean;
}

/** A new tournament: nothing locked. */
export const NEW_TOURNAMENT_LIMITS: FormLimits = {
  minGroupSize: 3,
  maxGroupSize: 6,
  rulesLocked: false,
  knockoutRulesLocked: false,
  thirdPlaceLocked: false,
  teamSystemLocked: false,
};

const firstAvailable = (items: CatalogItem[]) => items.find((item) => item.available)?.name ?? '';

/** Today's date in the device's time zone, as a date input wants it ("2026-11-17"). */
function todayIso(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${String(now.getFullYear())}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Starting values of the creation wizard (ITTF-style defaults). */
export function newTournamentValues(): SettingsFormValues {
  return {
    name: '',
    sport: firstAvailable(SPORTS),
    format: firstAvailable(FORMATS),
    modalities: [firstAvailable(MODALITIES)],
    categories: [],
    divisions: ['Masculino', 'Femenino'],
    // Starts today by default (it can be changed).
    startDate: todayIso(),
    endDate: '',
    location: '',
    tables: '',
    defaultGroupSize: '4',
    qualifiersPerGroup: 2,
    seeded: true,
    scoring: 'points',
    setsPerMatch: 5,
    knockoutSetsPerMatch: 5,
    gamePoints: '11',
    winMargin: '2',
    thirdPlaceMatch: false,
    pointsWin: '2',
    pointsLoss: '1',
    pointsWalkover: '0',
    teamSystem: 'olimpico',
  };
}

/** Current values of a tournament, for Configuración. */
export function formValuesOf({
  name,
  settings,
}: Pick<TournamentView, 'name' | 'settings'>): SettingsFormValues {
  return {
    name,
    sport: settings.sport,
    format: settings.format,
    modalities: settings.modalities,
    categories: settings.categories,
    divisions: settings.divisions,
    startDate: settings.startDate ?? '',
    endDate: settings.endDate ?? '',
    location: settings.location,
    tables: String(settings.tables),
    defaultGroupSize: String(settings.defaultGroupSize),
    qualifiersPerGroup: settings.qualifiersPerGroup,
    seeded: settings.seeded,
    scoring: settings.scoring,
    setsPerMatch: settings.setsPerMatch,
    knockoutSetsPerMatch: settings.knockoutSetsPerMatch,
    gamePoints: String(settings.gamePoints),
    winMargin: String(settings.winMargin),
    thirdPlaceMatch: settings.thirdPlaceMatch,
    pointsWin: String(settings.pointsWin),
    pointsLoss: String(settings.pointsLoss),
    pointsWalkover: String(settings.pointsWalkover),
    teamSystem: settings.teamSystem,
  };
}

/**
 * "Copiar formato de otro torneo": the general data typed in step 1 (name, modalities,
 * categories, dates, place) plus everything else (sport, format and rules) from `source`.
 */
export function withCopiedRules(
  general: SettingsFormValues,
  source: Pick<TournamentView, 'name' | 'settings'>,
): SettingsFormValues {
  return {
    ...formValuesOf(source),
    name: general.name,
    modalities: general.modalities,
    categories: general.categories,
    divisions: general.divisions,
    startDate: general.startDate,
    endDate: general.endDate,
    location: general.location,
    tables: general.tables,
  };
}

/** Most tables a tournament can have (the server checks the same limit). */
export const MAX_TABLES = 100;

/**
 * What is wrong in the form and where: the field (shown red, with the message under it) or
 * `source`, the tournament the format is copied from (creation wizard).
 */
export interface FormProblem {
  field: keyof SettingsFormValues | 'source';
  message: string;
}

/** The general data's fields (step 1 of the wizard). */
export const GENERAL_FIELDS: ReadonlySet<FormProblem['field']> = new Set([
  'name',
  'sport',
  'format',
  'modalities',
  'categories',
  'divisions',
  'startDate',
  'endDate',
  'location',
  'tables',
]);

/** First problem with the general data (step 1), or null. The server checks it again. */
export function generalProblem(values: SettingsFormValues): FormProblem | null {
  const problem = (field: FormProblem['field'], message: string) => ({ field, message });
  if (values.name.trim() === '') return problem('name', 'Escribe el nombre del torneo.');
  if (values.sport === '') return problem('sport', 'Elige el deporte.');
  if (values.format === '') return problem('format', 'Elige el formato.');
  if (values.modalities.length === 0) return problem('modalities', 'Elige al menos una modalidad.');
  if (values.categories.length === 0) {
    return problem('categories', 'Elige al menos una categoría.');
  }
  if (values.divisions.length === 0) {
    return problem('divisions', 'Elige la rama: Masculino, Femenino o Mixto.');
  }
  if (values.startDate === '') return problem('startDate', 'Elige la fecha de inicio.');
  if (values.endDate !== '' && values.endDate < values.startDate) {
    return problem('endDate', 'La fecha de fin no puede ser anterior a la de inicio.');
  }
  const tables = Number(values.tables);
  if (values.tables.trim() === '') return problem('tables', 'Escribe la cantidad de mesas.');
  if (!Number.isInteger(tables) || tables < 1 || tables > MAX_TABLES) {
    return problem(
      'tables',
      `La cantidad de mesas debe ser un número entero de 1 a ${String(MAX_TABLES)}.`,
    );
  }
  return null;
}

/**
 * The whole numbers of the format and rules (step 2) typed in a field. Points per set and the
 * margin are fixed (no field): settingsUpdateOf still checks them.
 */
const NUMBER_FIELDS = ['defaultGroupSize', 'pointsWin', 'pointsLoss', 'pointsWalkover'] as const;

const isInteger = (value: string) => value.trim() !== '' && Number.isInteger(Number(value));

/** First problem in the whole form (general data, then the numbers), or null. */
export function settingsProblem(values: SettingsFormValues): FormProblem | null {
  const general = generalProblem(values);
  if (general) return general;
  const wrong = NUMBER_FIELDS.find((field) => !isInteger(values[field]));
  return wrong ? { field: wrong, message: 'Escribe un número entero.' } : null;
}

function integer(value: string, label: string): number {
  if (!isInteger(value)) throw new Error(`${label}: escribe un número entero.`);
  return Number(value);
}

/** Form → API body; throws Error with a message for the first number that isn't one. */
export function settingsUpdateOf(values: SettingsFormValues): SettingsUpdate {
  return {
    name: values.name,
    sport: values.sport,
    format: values.format,
    modalities: values.modalities,
    categories: values.categories,
    divisions: values.divisions,
    startDate: values.startDate || null,
    endDate: values.endDate || null,
    location: values.location,
    tables: integer(values.tables, 'Cantidad de mesas'),
    defaultGroupSize: integer(values.defaultGroupSize, 'Participantes por grupo'),
    qualifiersPerGroup: values.qualifiersPerGroup,
    seeded: values.seeded,
    scoring: values.scoring,
    setsPerMatch: values.setsPerMatch,
    knockoutSetsPerMatch: values.knockoutSetsPerMatch,
    gamePoints: integer(values.gamePoints, 'Puntos por set'),
    winMargin: integer(values.winMargin, 'Diferencia mínima'),
    thirdPlaceMatch: values.thirdPlaceMatch,
    pointsWin: integer(values.pointsWin, 'Victoria'),
    pointsLoss: integer(values.pointsLoss, 'Derrota'),
    pointsWalkover: integer(values.pointsWalkover, 'No presentado (W.O.)'),
    teamSystem: values.teamSystem,
  };
}
