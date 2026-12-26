/**
 * Each podium step's gold, silver and bronze (a gradient from the top, its border and its
 * number's colour), for a `bg-linear-to-b border` block: the organizer's podium (Clasificación,
 * Resumen) and the public portal's.
 */
export const PODIUM_TONES = {
  1: 'from-yellow-300/55 to-amber-500/10 border-yellow-300/60 text-yellow-50',
  2: 'from-neutral-300/30 to-neutral-400/5 border-neutral-300/40 text-neutral-100',
  3: 'from-orange-400/35 to-orange-500/5 border-orange-400/40 text-orange-200',
} as const;
