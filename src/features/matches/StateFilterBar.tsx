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
      className="relative flex w-fit max-w-full flex-wrap gap-0.5 rounded-xl border border-white/[0.07] bg-neutral-950/40 p-1"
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
          className={`relative flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-display text-xs font-medium transition-colors ${
            state === value ? 'text-white' : 'text-neutral-400 hover:text-white'
          }`}
        >
          {label}
          <span
            className={`rounded-md px-1 text-[10px] tabular-nums ${
              state === value ? 'bg-white/15' : 'bg-white/[0.06]'
            }`}
          >
            {counts[value]}
          </span>
        </button>
      ))}
    </div>
  );
}
