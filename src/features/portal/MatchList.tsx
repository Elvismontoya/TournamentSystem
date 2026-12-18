import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import type { PortalMatch } from './matches.ts';
import { MatchRow } from './MatchRow.tsx';

/**
 * A list of matches (each a MatchRow) that shows its first `limit` and the rest on request, so a
 * table that played all day doesn't make a page endless.
 */
export function MatchList({
  matches,
  liveTables,
  showDay = false,
  limit = 5,
}: {
  matches: PortalMatch[];
  liveTables: Map<string, number>;
  showDay?: boolean;
  limit?: number;
}) {
  const [all, setAll] = useState(false);
  const shown = all ? matches : matches.slice(0, limit);
  const hidden = matches.length - shown.length;
  return (
    <div className="overflow-hidden rounded-2xl border border-court-line bg-court-surface">
      <ul className="divide-y divide-court-line">
        {shown.map((match) => (
          <MatchRow
            key={match.key}
            match={match}
            table={liveTables.get(match.key)}
            showDay={showDay}
          />
        ))}
      </ul>
      {hidden > 0 && (
        <button
          type="button"
          onClick={() => {
            setAll(true);
          }}
          className="flex w-full items-center justify-center gap-1.5 border-t border-court-line px-4 py-3 text-sm font-semibold text-court-blue hover:bg-court-bg"
        >
          Ver {hidden} {hidden === 1 ? 'partido más' : 'partidos más'}
          <ChevronDown className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
