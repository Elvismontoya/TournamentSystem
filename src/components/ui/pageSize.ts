/** Page size meaning "everything on one page" (the «Todos» choice of the pagination bar). */
export const SHOW_ALL = 0;

/** The rows of a page; with SHOW_ALL, every row. */
export function pageOf<T>(rows: T[], page: number, pageSize: number): T[] {
  if (pageSize === SHOW_ALL) return rows;
  return rows.slice((page - 1) * pageSize, page * pageSize);
}

/** How many pages the rows take (1 at least; 1 with SHOW_ALL). */
export function pageCount(total: number, pageSize: number): number {
  return pageSize === SHOW_ALL ? 1 : Math.max(1, Math.ceil(total / pageSize));
}
