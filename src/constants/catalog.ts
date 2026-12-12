// Catalogs for creating and configuring a tournament. For now they are fixed here; they
// will come from their own database tables (Deporte, Formato, Modalidad, Categoría), so
// each entry already has the shape of a row: an id, the name that gets saved, and whether
// it can be chosen yet. Only what the platform supports today is available.

import type { Division, Gender } from '../api/types.ts';

export interface CatalogItem {
  id: string;
  name: string;
  /** False: shown (to tell it's coming) but can't be chosen yet. */
  available: boolean;
}

export const SPORTS: CatalogItem[] = [
  { id: 'tenis-de-mesa', name: 'Tenis de mesa', available: true },
  { id: 'futbol', name: 'Fútbol', available: false },
  { id: 'baloncesto', name: 'Baloncesto', available: false },
  { id: 'voleibol', name: 'Voleibol', available: false },
];

export const FORMATS: CatalogItem[] = [
  { id: 'grupos-eliminacion', name: 'Grupos + eliminación', available: true },
  { id: 'grupos-sucesivos', name: 'Grupos sucesivos', available: true },
  { id: 'eliminacion-directa', name: 'Eliminación directa', available: false },
  { id: 'todos-contra-todos', name: 'Todos contra todos', available: false },
];

/** How players take part ("modalidad"). */
export const MODALITIES: CatalogItem[] = [
  { id: 'individual', name: 'Individual', available: true },
  { id: 'dobles', name: 'Dobles', available: true },
  { id: 'dobles-mixtos', name: 'Dobles mixtos', available: true },
  { id: 'equipos', name: 'Equipos', available: true },
];

/**
 * Divisions by gender ("rama"). Masculino and Femenino can go together (each one plays
 * apart); Mixto goes alone (men and women play together).
 */
export const DIVISIONS: { value: Division; label: string; text: string }[] = [
  { value: 'Masculino', label: 'Masculino', text: 'Solo hombres' },
  { value: 'Femenino', label: 'Femenino', text: 'Solo mujeres' },
  { value: 'Mixto', label: 'Mixto', text: 'Hombres y mujeres juntos' },
];

export const GENDERS: { value: Gender; label: string }[] = [
  { value: 'F', label: 'Femenino' },
  { value: 'M', label: 'Masculino' },
];

/** Age categories. A tournament can include several (or all). */
export const CATEGORIES: CatalogItem[] = [
  { id: 'sub-11', name: 'Sub 11', available: true },
  { id: 'sub-13', name: 'Sub 13', available: true },
  { id: 'sub-15', name: 'Sub 15', available: true },
  { id: 'sub-19', name: 'Sub 19', available: true },
  { id: 'sub-21', name: 'Sub 21', available: true },
  { id: 'mayores', name: 'Mayores', available: true },
];
