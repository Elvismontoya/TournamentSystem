import type { ReactNode } from 'react';

/** "12 de 40 partidos jugados": goes in the section header of Grupos, Partidos and Llaves. */
export function PlayedCounter({ played, total }: { played: number; total: number }) {
  return (
    <p className="flex items-baseline gap-2">
      <span className="font-display text-2xl font-bold text-white tabular-nums">{played}</span>
      <span className="text-sm text-neutral-400">de {total} partidos jugados</span>
    </p>
  );
}

/**
 * The bar under the section header of Grupos, Partidos and Llaves, the same in all three: on
 * the left a filter or a note, on the right the actions and then the search. From sm up it
 * stays under the top bar (h-16 + its border) and the competition picker (--picker-h, set by
 * TournamentLayout) while scrolling; on a phone it scrolls away,
 * since its rows of buttons would cover a good part of the screen. The strip itself is
 * see-through and lets clicks pass, only its contents take them.
 */
export function PageToolbar({
  start,
  actions,
  search,
}: {
  start?: ReactNode;
  actions?: ReactNode;
  search?: ReactNode;
}) {
  return (
    <div className="pointer-events-none z-10 -my-3 sm:sticky sm:top-[calc(65px+var(--picker-h,0px))] flex flex-wrap items-center justify-between gap-3 py-3 [&_input]:shadow-lg [&_input]:shadow-black/40">
      <div className="pointer-events-auto">{start}</div>
      {/* On the right, also when it doesn't fit beside the filter and goes to its own row. */}
      <div className="ml-auto flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
        {actions && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
            {actions}
          </div>
        )}
        {search && <div className="pointer-events-auto min-w-0 flex-1 sm:flex-none">{search}</div>}
      </div>
    </div>
  );
}
