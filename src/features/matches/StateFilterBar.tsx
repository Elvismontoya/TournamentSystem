import { STATE_FILTERS, type StateFilter } from './matchState.ts';
import { SegmentedIndicator } from '../../components/ui/SegmentedIndicator.tsx';

/**
 * By state: how many of the matches found are in each, and only those of one. Right next to
 * the search (in Partidos and Llaves).
 */
export function StateFilterBar({
  state,
  counts,
  onChange,
}: {
  state: StateFilter;
  counts: Record<StateFilter, number>;
  onChange: (state: StateFilter) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Estado de los partidos"
      className="relative flex w-fit max-w-full flex-wrap gap-0.5 rounded-full border border-white/10 bg-neutral-900/60 p-0.5"
    >
      <SegmentedIndicator active={state} />
      {STATE_FILTERS.map(([value, label]) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={state === value}
          data-segment-active={state === value}
          onClick={() => {
            onChange(value);
          }}
          className={`relative flex items-center gap-1.5 rounded-full px-2.5 py-1 font-display text-[11px] font-semibold tracking-wide uppercase transition-colors ${
            state === value ? 'text-white' : 'text-neutral-400 hover:text-white'
          }`}
        >
          {label}
          <span
            className={`rounded-full px-1 text-[10px] tabular-nums ${
              state === value ? 'bg-white/20' : 'bg-neutral-800'
            }`}
          >
            {counts[value]}
          </span>
        </button>
      ))}
    </div>
  );
}
