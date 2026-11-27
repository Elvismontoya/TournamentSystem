import { ChevronLeft, ChevronRight } from 'lucide-react';

// Pagination bar of a table: what rows are shown, rows per page and the pages
// (first, last and the ones around the current, with "…" between).

const pageButton =
  'grid h-8 min-w-8 place-items-center rounded-lg px-2 font-display text-sm tabular-nums transition-colors';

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

export function Pagination({
  page,
  pageSize,
  total,
  pageSizes = [10, 25, 50, 100],
  label = 'jugadores',
  onPageChange,
  onPageSizeChange,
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
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);

  return (
    <nav
      aria-label="Paginación"
      className="flex flex-col gap-3 border-t border-neutral-800 px-4 py-3 text-sm text-neutral-400 sm:flex-row sm:items-center sm:justify-between sm:px-5"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="tabular-nums">
          {from}–{to} de {total} {label}
        </span>
        {onPageSizeChange && (
          <label className="flex items-center gap-2">
            <span>Por página</span>
            <select
              value={pageSize}
              onChange={(event) => {
                onPageSizeChange(Number(event.target.value));
              }}
              className="h-8 rounded-lg border border-neutral-800 bg-neutral-900 px-2 text-neutral-100 focus:border-primary-500 focus:outline-none"
            >
              {pageSizes.map((size) => (
                <option key={size} value={size}>
                  {size}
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
