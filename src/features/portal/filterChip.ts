/**
 * An option of a filter on the public pages (a competition, a day, a round, what Inicio lists),
 * the same everywhere: the chosen one light; the others on the surface, with a blue hover; a
 * locked one faded.
 */
export const filterChip = (chosen: boolean) =>
  `shrink-0 rounded-xl px-3.5 py-2 text-sm font-semibold ring-1 transition active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-35 disabled:active:scale-100 ${
    chosen
      ? 'bg-court-ink text-court-bg ring-court-ink'
      : 'bg-court-surface text-court-ink ring-court-line enabled:hover:bg-court-blue/10 enabled:hover:ring-court-accent/50'
  }`;
