import type { ReactNode } from 'react';
import { Dockable } from './Dockable.tsx';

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
 * the left a filter or a note, on the right the actions and then the search. From sm up, the
 * actions and the search move into the competition picker's band when the page scrolls them up
 * to it (Dockable). The strip itself is see-through and lets clicks pass, only its contents
 * take them.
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
    <div className="pointer-events-none -my-3 flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="pointer-events-auto">{start}</div>
      {(actions ?? search) && (
        // On the right, also when it doesn't fit beside the filter and goes to its own row.
        <Dockable className="ml-auto flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
          {actions && (
            <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
              {actions}
            </div>
          )}
          {search && (
            <div className="pointer-events-auto min-w-0 flex-1 sm:flex-none">{search}</div>
          )}
        </Dockable>
      )}
    </div>
  );
}
