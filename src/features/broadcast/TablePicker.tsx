import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState, useSyncExternalStore, type ReactNode } from 'react';

/** Under 40rem (a phone) the tables go 10 a page, in two rows of five numbers; wider, 16. */
const NARROW = '(max-width: 39.999rem)';
const PAGE_NARROW = 10;
const PAGE_WIDE = 16;

function subscribe(change: () => void) {
  const query = window.matchMedia(NARROW);
  query.addEventListener('change', change);
  return () => {
    query.removeEventListener('change', change);
  };
}

function useNarrow(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(NARROW).matches,
    () => false,
  );
}

/**
 * The broadcast's tables, a page at a time when there are many (the one chosen marked, the ones
 * on air with a red dot; an arrow carries the dot too when a table on air is on that side).
 */
export function TablePicker({
  tables,
  table,
  onAir,
  onChoose,
}: {
  /** How many tables the broadcast has (numbered from 1). */
  tables: number;
  /** The table chosen. */
  table: number;
  onAir: (table: number) => boolean;
  onChoose: (table: number) => void;
}) {
  const size = useNarrow() ? PAGE_NARROW : PAGE_WIDE;
  const pages = Math.max(1, Math.ceil(tables / size));
  // The page browsed with the arrows (null: the chosen table's one).
  const [browsed, setBrowsed] = useState<number | null>(null);
  const page = Math.min(pages - 1, Math.max(0, browsed ?? Math.floor((table - 1) / size)));
  const first = page * size + 1;
  const last = Math.min(tables, first + size - 1);
  const numbers = Array.from({ length: last - first + 1 }, (_, index) => first + index);
  const paged = pages > 1;

  const airBefore = paged && Array.from({ length: first - 1 }, (_, i) => i + 1).some(onAir);
  const airAfter =
    paged && Array.from({ length: tables - last }, (_, i) => last + 1 + i).some(onAir);

  const go = (step: number) => {
    setBrowsed(Math.min(pages - 1, Math.max(0, page + step)));
  };

  return (
    <nav aria-label="Mesas" className="relative z-10 -mt-4 flex flex-col gap-2">
      <div className="flex items-start gap-1.5">
        {paged && (
          <PageArrow
            label="Mesas anteriores"
            disabled={page === 0}
            onAir={airBefore}
            onClick={() => {
              go(-1);
            }}
          >
            <ChevronLeft className="size-5" aria-hidden="true" />
          </PageArrow>
        )}
        <ul className="grid min-w-0 flex-1 grid-cols-5 gap-1.5 sm:flex sm:flex-wrap">
          {numbers.map((number) => (
            <li key={number} className="min-w-0">
              <button
                type="button"
                aria-current={number === table ? 'page' : undefined}
                onClick={() => {
                  setBrowsed(null);
                  onChoose(number);
                }}
                className={`flex h-10 w-full items-center justify-center gap-2 rounded-xl px-3 font-display text-sm font-medium whitespace-nowrap transition-colors sm:px-4 ${
                  number === table
                    ? 'bg-primary-600 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.16)]'
                    : 'border border-white/10 text-neutral-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {onAir(number) && (
                  <span
                    className="size-2 shrink-0 rounded-full bg-red-500 shadow-[0_0_6px] shadow-red-500"
                    aria-label="al aire"
                  />
                )}
                <span className="max-sm:sr-only">Mesa </span>
                {number}
              </button>
            </li>
          ))}
        </ul>
        {paged && (
          <PageArrow
            label="Mesas siguientes"
            disabled={page === pages - 1}
            onAir={airAfter}
            onClick={() => {
              go(1);
            }}
          >
            <ChevronRight className="size-5" aria-hidden="true" />
          </PageArrow>
        )}
      </div>
      {paged && (
        <p className="text-center text-xs text-neutral-400 tabular-nums" aria-live="polite">
          Mesas {first}–{last} de {tables}
        </p>
      )}
    </nav>
  );
}

function PageArrow({
  label,
  disabled,
  onAir,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  /** A table on air on that side. */
  onAir: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={onAir ? `${label} (hay mesas al aire)` : label}
      disabled={disabled}
      onClick={onClick}
      className="relative grid size-10 shrink-0 place-items-center rounded-full border border-white/10 text-neutral-200 transition-[background-color,transform] duration-100 hover:bg-white/10 active:scale-95 disabled:cursor-not-allowed disabled:opacity-30 disabled:active:scale-100 motion-reduce:active:scale-100"
    >
      {children}
      {onAir && !disabled && (
        <span
          aria-hidden="true"
          className="absolute top-1 right-1 size-2 rounded-full bg-red-500 shadow-[0_0_6px] shadow-red-500"
        />
      )}
    </button>
  );
}
