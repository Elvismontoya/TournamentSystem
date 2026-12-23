/**
 * A list of rows (matches, standings) in one column on a phone and two on a wide screen, so a
 * row doesn't stretch the whole page with its score far from its names. Each row draws the
 * line under it (and the left column the one beside it): the list goes 1px under its card, so
 * the last row's line hides under the card's edge (its card must clip: overflow-hidden).
 * Its columns may shrink below a name kept on one line (grid-cols-1): else a long name widens the
 * list past its card, and the card hides the scores.
 */
export const ROW_COLUMNS =
  'grid -mb-px grid-cols-1 lg:grid-cols-2 [&>li]:border-b [&>li]:border-court-line lg:[&>li:nth-child(odd)]:border-r lg:[&>li:nth-child(odd):last-child]:border-r-0';

/** The card around such a list. */
export const ROW_CARD = 'overflow-hidden court-card rounded-2xl border';
