import { ArrowDown, ArrowUp } from 'lucide-react';
import { useState } from 'react';
import type { BracketSlot, KnockoutView } from '../../api/types.ts';
import { BookBracket, type BookPart } from './BookBracket.tsx';
import { SegmentedIndicator } from '../../components/ui/SegmentedIndicator.tsx';

/** What to show for a bracket position. */
export interface SlotInfo {
  /** "1.º G1", "2.º G3"…, a pair's seed ("S1") or "Bye". */
  label: string;
  place: 1 | 2 | null;
  /**
   * Player once the group is decided (null while pending); for a pair, both names and the Nr.
   * of its first player (typing either player's Nr. finds the pair).
   */
  player: { name: string; delegation: string; bib: number } | null;
}

interface BracketViewProps {
  draw: KnockoutView;
  describe: (slot: BracketSlot) => SlotInfo;
  /** Names the bracket for what was last seen of it: the new winners travel (BookBracket). */
  seenKey?: string;
}

/** Match ID on a match's corner: the number used to print its scoresheet. */
function MatchIdTag({ id }: { id: number }) {
  return (
    <span
      title={`ID del partido: ${String(id)}`}
      className="absolute -top-2 -left-2 z-10 rounded-md border border-neutral-700 bg-neutral-950 px-1.5 font-display text-[10px] leading-4 font-bold text-neutral-300 tabular-nums"
    >
      #{id}
    </span>
  );
}

/* ---------- Two-column layout of the positions (hand-made bracket editor) ---------- */

/** First-round pairs of positions starting at `from`: [[from, from+1], [from+2, from+3], …] */
function firstRoundPairs(from: number, players: number): [number, number][] {
  return Array.from({ length: players / 2 }, (_, index) => [
    from + index * 2,
    from + index * 2 + 1,
  ]);
}

/** Arrow telling whether a bracket position goes "por arriba" (top half) or "por abajo". */
export function HalfArrow({ position, size }: { position: number; size: number }) {
  const top = position <= size / 2;
  const Icon = top ? ArrowUp : ArrowDown;
  const text = top ? 'Va por arriba (parte alta)' : 'Va por abajo (parte baja)';
  return (
    <span title={text} className="inline-flex shrink-0">
      <Icon
        className={`size-3.5 ${top ? 'text-sky-300' : 'text-tertiary-300'}`}
        strokeWidth={2.5}
        aria-hidden="true"
      />
      <span className="sr-only">{text}</span>
    </span>
  );
}

/**
 * Every position in two columns (top half | bottom half), first-round pairs joined by a
 * bracket line pointing to the centre. Used to edit the draw by hand.
 */
export function CompactLayout({
  size,
  renderRow,
  matchId,
}: {
  size: number;
  renderRow: (position: number) => React.ReactNode;
  /** Match ID of each first-round pair (by match index), shown on its corner. */
  matchId?: (matchIndex: number) => number;
}) {
  const half = size / 2;

  return (
    <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
      {[1, half + 1].map((from) => {
        const isTop = from === 1;
        return (
          <section key={from} aria-label={isTop ? 'Parte alta' : 'Parte baja'}>
            <p className="mb-2 font-display text-xs font-semibold tracking-wider text-neutral-500 uppercase">
              {isTop ? 'Parte alta' : 'Parte baja'} · {from}–{from + half - 1}
            </p>
            <ol className="flex flex-col gap-1.5">
              {firstRoundPairs(from, half).map(([a, b]) => (
                <li key={a} className={`flex ${isTop ? '' : 'flex-row-reverse'}`}>
                  <div className="relative min-w-0 flex-1 divide-y divide-white/10 rounded-lg border border-white/10 bg-neutral-900">
                    {matchId && <MatchIdTag id={matchId((a - 1) / 2)} />}
                    {renderRow(a)}
                    {renderRow(b)}
                  </div>
                  {/* Bracket line joining the pair, pointing to the centre (the final). */}
                  <span
                    aria-hidden="true"
                    className={`my-4 w-3 shrink-0 border-y border-neutral-600 ${
                      isTop ? 'rounded-r border-r' : 'rounded-l border-l'
                    }`}
                  />
                </li>
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

/* ---------- Public component ---------- */

/**
 * The bracket laid out like the federation's book (numbered positions, match IDs, winners
 * and results up to the champion), whole or by halves: "parte alta" (top) and "parte baja"
 * (bottom), each up to its finalist.
 */
export function BracketView({ draw, describe, seenKey }: BracketViewProps) {
  const [part, setPart] = useState<BookPart>('all');
  const half = draw.size / 2;
  const parts: { id: BookPart; label: string; range?: string }[] = [
    { id: 'all', label: 'Completo' },
    { id: 'top', label: 'Parte alta', range: `1–${String(half)}` },
    { id: 'bottom', label: 'Parte baja', range: `${String(half + 1)}–${String(draw.size)}` },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* With only the final there are no halves. */}
      {draw.rounds.length > 1 && (
        // The same segmented control as the other pages, with the sliding pill.
        <div
          role="radiogroup"
          aria-label="Parte del cuadro"
          className="relative flex w-fit max-w-full flex-wrap gap-0.5 rounded-full border border-white/10 bg-neutral-900/60 p-0.5"
        >
          <SegmentedIndicator active={part} />
          {parts.map((option) => (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={part === option.id}
              data-segment-active={part === option.id}
              onClick={() => {
                setPart(option.id);
              }}
              className={`relative rounded-full px-3 py-1 font-display text-[11px] font-semibold tracking-wide uppercase transition-colors ${
                part === option.id ? 'text-white' : 'text-neutral-400 hover:text-white'
              }`}
            >
              {option.label}
              {option.range && (
                <span
                  className={`ml-1.5 tabular-nums ${
                    part === option.id ? 'text-primary-100' : 'text-neutral-500'
                  }`}
                >
                  {option.range}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      <BookBracket
        draw={draw}
        part={part}
        seenKey={seenKey}
        slotLabel={(position) => {
          const slot = draw.slots.at(position - 1);
          return slot ? describe(slot).label : '';
        }}
      />
    </div>
  );
}
