import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { SHOW_ALL } from './pageSize.ts';

// Pagination bar of a table: what rows are shown, rows per page and the pages
// (first, last and the ones around the current, with "…" between).

const pageButton =
  'grid h-8 min-w-8 place-items-center rounded-full px-2 font-display text-sm tabular-nums transition-colors';

/** Pages to show: 1 … 4 5 6 … 12 (null = a gap). */
function pageList(page: number, pages: number): (number | null)[] {
  const shown = new Set([1, pages, page - 1, page, page + 1]);
  const list: (number | null)[] = [];
  for (let number = 1; number <= pages; number++) {
    if (!shown.has(number)) continue;
    const previous = list.at(-1);
    if (typeof previous === 'number' && number - previous > 1) list.push(null);
    list.push(number);
  }
  return list;
}

/** Most rows a page can be asked for (more is «Todos»). */
const MAX_PAGE_SIZE = 200;

/**
 * "Por página": a number typed by the person (applied on Enter or when leaving the box) and a
 * «Todos» button for everything on one page.
 */
function FreeSize({ pageSize, onChange }: { pageSize: number; onChange: (size: number) => void }) {
  const showingAll = pageSize === SHOW_ALL;
  // What is being typed; applied once it's a whole number from 1 up.
  const [draft, setDraft] = useState(showingAll ? '' : String(pageSize));
  const apply = () => {
    const size = Number(draft);
    if (Number.isInteger(size) && size >= 1) {
      onChange(Math.min(size, MAX_PAGE_SIZE));
      setDraft(String(Math.min(size, MAX_PAGE_SIZE)));
    } else {
      // Not a valid number: back to what is shown.
      setDraft(showingAll ? '' : String(pageSize));
    }
  };
  return (
    <div className="flex items-center gap-2">
      <label className="flex items-center gap-2">
        <span>Por página</span>
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_PAGE_SIZE}
          value={draft}
          placeholder={showingAll ? 'Todos' : undefined}
          onChange={(event) => {
            setDraft(event.target.value);
          }}
          onBlur={apply}
          onKeyDown={(event) => {
            if (event.key === 'Enter') apply();
          }}
          className="h-8 w-16 rounded-full border border-white/10 bg-neutral-900 px-2 text-center text-neutral-100 tabular-nums placeholder:text-neutral-500 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30 focus:outline-none"
        />
      </label>
      <button
        type="button"
        aria-pressed={showingAll}
        onClick={() => {
          setDraft('');
          onChange(SHOW_ALL);
        }}
        className={`h-8 rounded-full px-4 font-display text-sm font-medium transition-colors ${
          showingAll
            ? 'bg-primary-600 text-white'
            : 'border border-white/10 text-neutral-300 hover:bg-neutral-800 hover:text-white'
        }`}
      >
        Todos
      </button>
    </div>
  );
}

export function Pagination({
  page,
  pageSize,
  total,
  pageSizes = [10, 25, 50, 100],
  label = 'jugadores',
  onPageChange,
  onPageSizeChange,
  freeSize = false,
}: {
  /** Current page, from 1. */
  page: number;
  pageSize: number;
  /** Rows in all (after filtering). */
  total: number;
  pageSizes?: number[];
  /** What the rows are, plural ("jugadores"). */
  label?: string;
  onPageChange: (page: number) => void;
  /** Left out, the page size is fixed (no "Por página" choice). */
  onPageSizeChange?: (size: number) => void;
  /** Any number typed per page (and «Todos»), instead of the list of `pageSizes`. */
  freeSize?: boolean;
}) {
  // SHOW_ALL: everything on one page.
  const size = pageSize === SHOW_ALL ? Math.max(1, total) : pageSize;
  const pages = Math.max(1, Math.ceil(total / size));
  const from = total === 0 ? 0 : (page - 1) * size + 1;
  const to = Math.min(total, page * size);

  return (
    <nav
      aria-label="Paginación"
      className="flex flex-col gap-3 border-t border-white/10 px-4 py-3 text-sm text-neutral-400 sm:flex-row sm:items-center sm:justify-between sm:px-5"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="tabular-nums">
          {from}–{to} de {total} {label}
        </span>
        {onPageSizeChange && freeSize && (
          <FreeSize pageSize={pageSize} onChange={onPageSizeChange} />
        )}
        {onPageSizeChange && !freeSize && (
          <label className="flex items-center gap-2">
            <span>Por página</span>
            <select
              value={pageSize}
              onChange={(event) => {
                onPageSizeChange(Number(event.target.value));
              }}
              className="h-8 rounded-full border border-white/10 bg-neutral-900 px-2 text-neutral-100 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30 focus:outline-none"
            >
              {pageSizes.map((choice) => (
                <option key={choice} value={choice}>
                  {choice === SHOW_ALL ? 'Todos' : choice}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {pages > 1 && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Página anterior"
            disabled={page <= 1}
            onClick={() => {
              onPageChange(page - 1);
            }}
            className={`${pageButton} text-neutral-300 hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent`}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          {pageList(page, pages).map((number, index) =>
            number === null ? (
              <span key={`gap-${String(index)}`} className="px-1 text-neutral-600">
                …
              </span>
            ) : (
              <button
                key={number}
                type="button"
                aria-label={`Página ${String(number)}`}
                aria-current={number === page ? 'page' : undefined}
                onClick={() => {
                  onPageChange(number);
                }}
                className={`${pageButton} ${
                  number === page
                    ? 'bg-primary-500/15 font-semibold text-primary-200'
                    : 'text-neutral-300 hover:bg-neutral-800'
                }`}
              >
                {number}
              </button>
            ),
          )}
          <button
            type="button"
            aria-label="Página siguiente"
            disabled={page >= pages}
            onClick={() => {
              onPageChange(page + 1);
            }}
            className={`${pageButton} text-neutral-300 hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent`}
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </nav>
  );
}
