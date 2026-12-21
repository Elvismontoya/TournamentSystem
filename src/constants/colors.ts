// Colours of the branches, modalities and categories, in one place. The branches follow the
// federation's books, as the program grid and the printed sheets already do: men light blue,
// women pink, mixed amber. Modalities: each its own (mixed doubles amber, as «mixto»).
// Categories climb from green (the youngest) to cobalt (Mayores). Full class names, so
// Tailwind finds them.

import type { Division, Gender } from '../api/types.ts';

export interface PillTone {
  /** The icon (or the empty dot's border) on the pill, chosen or not. */
  text: string;
  /** The empty dot of a pill without icon (categories), not chosen. */
  ring: string;
  /** The dot filled when chosen. */
  dot: string;
  /** The pill when chosen: border, background and glow. */
  chosen: string;
}

/** Cobalt: anything without its own colour. */
export const DEFAULT_TONE: PillTone = {
  text: 'text-primary-300',
  ring: 'border-primary-400/50',
  dot: 'border-primary-400 bg-primary-500',
  chosen: 'border-primary-400 bg-primary-500/15 shadow-primary-500/20',
};

export const PILL_TONES: Partial<Record<string, PillTone>> = {
  // Branches.
  Masculino: {
    text: 'text-sky-300',
    ring: 'border-sky-400/50',
    dot: 'border-sky-400 bg-sky-500',
    chosen: 'border-sky-400 bg-sky-500/15 shadow-sky-500/20',
  },
  Femenino: {
    text: 'text-pink-300',
    ring: 'border-pink-400/50',
    dot: 'border-pink-400 bg-pink-500',
    chosen: 'border-pink-400 bg-pink-500/15 shadow-pink-500/20',
  },
  Mixto: {
    text: 'text-amber-300',
    ring: 'border-amber-400/50',
    dot: 'border-amber-400 bg-amber-500',
    chosen: 'border-amber-400 bg-amber-500/15 shadow-amber-500/20',
  },
  // Modalities.
  Individual: DEFAULT_TONE,
  Dobles: {
    text: 'text-violet-300',
    ring: 'border-violet-400/50',
    dot: 'border-violet-400 bg-violet-500',
    chosen: 'border-violet-400 bg-violet-500/15 shadow-violet-500/20',
  },
  'Dobles mixtos': {
    text: 'text-amber-300',
    ring: 'border-amber-400/50',
    dot: 'border-amber-400 bg-amber-500',
    chosen: 'border-amber-400 bg-amber-500/15 shadow-amber-500/20',
  },
  Equipos: {
    text: 'text-secondary-300',
    ring: 'border-secondary-400/50',
    dot: 'border-secondary-400 bg-secondary-500',
    chosen: 'border-secondary-400 bg-secondary-500/15 shadow-secondary-500/20',
  },
  // Categories, youngest to oldest.
  U9: {
    text: 'text-lime-300',
    ring: 'border-lime-400/50',
    dot: 'border-lime-400 bg-lime-500',
    chosen: 'border-lime-400 bg-lime-500/15 shadow-lime-500/20',
  },
  U11: {
    text: 'text-emerald-300',
    ring: 'border-emerald-400/50',
    dot: 'border-emerald-400 bg-emerald-500',
    chosen: 'border-emerald-400 bg-emerald-500/15 shadow-emerald-500/20',
  },
  U13: {
    text: 'text-teal-300',
    ring: 'border-teal-400/50',
    dot: 'border-teal-400 bg-teal-500',
    chosen: 'border-teal-400 bg-teal-500/15 shadow-teal-500/20',
  },
  U15: {
    text: 'text-cyan-300',
    ring: 'border-cyan-400/50',
    dot: 'border-cyan-400 bg-cyan-500',
    chosen: 'border-cyan-400 bg-cyan-500/15 shadow-cyan-500/20',
  },
  U19: {
    text: 'text-blue-300',
    ring: 'border-blue-400/50',
    dot: 'border-blue-400 bg-blue-500',
    chosen: 'border-blue-400 bg-blue-500/15 shadow-blue-500/20',
  },
  U21: {
    text: 'text-indigo-300',
    ring: 'border-indigo-400/50',
    dot: 'border-indigo-400 bg-indigo-500',
    chosen: 'border-indigo-400 bg-indigo-500/15 shadow-indigo-500/20',
  },
  Mayores: {
    text: 'text-primary-300',
    ring: 'border-primary-400/60',
    dot: 'border-primary-400 bg-primary-600',
    chosen: 'border-primary-400 bg-primary-600/25 shadow-primary-600/30',
  },
  // Libre (integrado): men and women together, warm as the mixed branch.
  Libre: {
    text: 'text-orange-300',
    ring: 'border-orange-400/50',
    dot: 'border-orange-400 bg-orange-500',
    chosen: 'border-orange-400 bg-orange-500/15 shadow-orange-500/20',
  },
};

/** A branch's tag (the creation wizard's preview). */
export const DIVISION_BADGE: Partial<Record<string, string>> = {
  Masculino: 'border-sky-400/40 bg-sky-500/10 text-sky-200',
  Femenino: 'border-pink-400/40 bg-pink-500/10 text-pink-200',
  Mixto: 'border-amber-400/40 bg-amber-500/10 text-amber-200',
};

/** A branch's colours across the app (its mark, menus, lists). */
export interface DivisionTone {
  /** Its icon, or a strong text. */
  text: string;
  /** A softer text beside it (the category chosen in the picker). */
  soft: string;
  /** A button holding the competition shown: border and background. */
  active: string;
  /** The thin band at the left of a list of the branch. */
  edge: string;
}

export const DIVISION_TONE: Record<Division, DivisionTone> = {
  Masculino: {
    text: 'text-sky-300',
    soft: 'text-sky-200',
    active: 'border-sky-400 bg-sky-500/15',
    edge: 'border-l-sky-400',
  },
  Femenino: {
    text: 'text-pink-300',
    soft: 'text-pink-200',
    active: 'border-pink-400 bg-pink-500/15',
    edge: 'border-l-pink-400',
  },
  Mixto: {
    text: 'text-amber-300',
    soft: 'text-amber-200',
    active: 'border-amber-400 bg-amber-500/15',
    edge: 'border-l-amber-400',
  },
};

/** A player's gender (F/M) as a small round tag. */
export const GENDER_BADGE: Record<Gender, string> = {
  F: 'bg-pink-500/15 text-pink-300',
  M: 'bg-sky-500/15 text-sky-300',
};
