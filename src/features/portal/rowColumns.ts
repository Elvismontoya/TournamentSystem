/**
 * A list of rows (matches, standings) in one column on a phone and two on a wide screen, so a
 * row doesn't stretch the whole page with its score far from its names. Each row draws the
 * line under it (and the left column the one beside it): the list goes 1px under its card, so
 * the last row's line hides under the card's edge (its card must clip: overflow-hidden).
 */
export const ROW_COLUMNS =
  'grid -mb-px lg:grid-cols-2 [&>li]:border-b [&>li]:border-court-line lg:[&>li:nth-child(odd)]:border-r lg:[&>li:nth-child(odd):last-child]:border-r-0';

/**
 * The same, two columns only on a very wide screen: for a list beside a side column (Inicio's
 * matches), narrower than the page.
 */
export const ROW_COLUMNS_WIDE =
  'grid -mb-px xl:grid-cols-2 [&>li]:border-b [&>li]:border-court-line xl:[&>li:nth-child(odd)]:border-r xl:[&>li:nth-child(odd):last-child]:border-r-0';

/** The card around such a list. */
export const ROW_CARD = 'overflow-hidden court-card rounded-2xl border';
