import { ChevronDown } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { PortalMatch } from './matches.ts';
import { MatchRow } from './MatchRow.tsx';
import { ROW_CARD, ROW_COLUMNS, ROW_COLUMNS_WIDE } from './rowColumns.ts';

/**
 * A list of matches (each a MatchRow) that shows its first `limit` and the rest on request, so a
 * table that played all day doesn't make a page endless. `header`: a bar over the rows (a
 * competition's name, as a live-scores app heads each league); then the rows name only their
 * phase. `columns`: two columns from a wide screen (`lg`, a list as wide as the page) or a very wide one
 * (`xl`, a list beside a side column).
 */
export function MatchList({
  matches,
  liveTables,
  showDay = false,
  limit = 5,
  header,
  columns,
}: {
  matches: PortalMatch[];
  liveTables: Map<string, number>;
  showDay?: boolean;
  limit?: number;
  header?: ReactNode;
  columns?: 'lg' | 'xl';
}) {
  const [all, setAll] = useState(false);
  const shown = all ? matches : matches.slice(0, limit);
  const hidden = matches.length - shown.length;
  return (
    <div className={ROW_CARD}>
      {header && (
        <div className="border-b border-court-line bg-court-raise px-4 py-2.5">{header}</div>
      )}
      <ul
        className={
          columns === 'lg'
            ? ROW_COLUMNS
            : columns === 'xl'
              ? ROW_COLUMNS_WIDE
              : 'divide-y divide-court-line'
        }
      >
        {shown.map((match) => (
          <MatchRow
            key={match.key}
            match={match}
            table={liveTables.get(match.key)}
            showDay={showDay}
            context={header ? 'phase' : 'full'}
          />
        ))}
      </ul>
      {hidden > 0 && (
        <button
          type="button"
          onClick={() => {
            setAll(true);
          }}
          className="flex w-full items-center justify-center gap-1.5 border-t border-court-line px-4 py-3 text-sm font-semibold text-court-accent hover:bg-court-raise active:bg-court-raise"
        >
          Ver {hidden} {hidden === 1 ? 'partido más' : 'partidos más'}
          <ChevronDown className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
