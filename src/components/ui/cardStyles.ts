/**
 * The two kinds of card, the same on every page:
 * - a surface: a block on the page (a section's panel, a table, a list of matches): the
 *   `surface` material (index.css): solid ink, a border that catches the light at the top, a
 *   soft shadow;
 * - an inset: a block inside a surface (a step, a team's lineup), a step less rounded and darker.
 * The outer radius is always the bigger one, so nesting reads at a glance.
 */
export const surfaceClass = 'surface rounded-3xl border';

/** A surface's room inside, when it has no other padding. */
export const surfacePadding = 'p-5 sm:p-6';

export const insetClass = 'rounded-2xl border border-white/[0.06] bg-neutral-950/40';
