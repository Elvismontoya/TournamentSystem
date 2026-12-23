// Pieces of the public pages (their own look, apart from the app's): a scoreboard's tiles, the
// «en vivo» mark, a section's title, an empty state, a side's name, a header's photo and the
// ball crossing it.
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { MatchCard } from '../../api/types.ts';
import { CARD_NAME } from './format.ts';
import { useChangeCount } from './useChangeCount.ts';

/**
 * A number on a tile, as a table's scoreboard shows it: `blue` (sets), `ball` (the points of
 * the set being played), `light` (a finished set, or what isn't being played). `live`: the
 * number drops in each time it changes (a live scoreboard), not when the page opens.
 */
export function ScoreTile({
  value,
  tone = 'blue',
  size = 'md',
  label,
  live = false,
}: {
  value: number | string;
  tone?: 'blue' | 'ball' | 'light' | 'win';
  size?: 'sm' | 'md';
  /** What the number is, for screen readers ("Sets", "Puntos"). */
  label?: string;
  live?: boolean;
}) {
  const changes = useChangeCount(value);
  const tones = {
    blue: 'bg-linear-to-b from-court-blue to-court-deep text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.22),inset_0_-2px_0_rgb(0_0_0/0.25)]',
    ball: 'bg-court-ball text-court-bg shadow-[0_0_18px_rgb(255_107_26/0.35)]',
    light: 'bg-court-raise text-court-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.05)]',
    win: 'bg-court-win text-white',
  };
  const sizes = {
    sm: 'h-7 min-w-7 px-1 text-base',
    md: 'h-10 min-w-10 px-1.5 text-2xl',
  };
  return (
    <span
      aria-label={label === undefined ? undefined : `${label}: ${String(value)}`}
      className={`inline-grid place-items-center overflow-hidden rounded-md font-poster leading-none tabular-nums ${tones[tone]} ${sizes[size]}`}
    >
      {live ? (
        <span key={changes} className={changes > 0 ? 'motion-safe:animate-score' : undefined}>
          {value}
        </span>
      ) : (
        value
      )}
    </span>
  );
}

/**
 * A card as the umpire shows it: yellow (A), yellow and red (AR1, AR2) or the time-out's
 * letters (TO); its name on hover. The public page shows the card alone, never why.
 */
export function CardChip({ card, size = 'sm' }: { card: MatchCard; size?: 'sm' | 'md' }) {
  const box = size === 'sm' ? 'h-4 min-w-4 text-[9px]' : 'h-6 min-w-7 text-[11px]';
  const tone =
    card === 'A'
      ? 'bg-yellow-400 text-neutral-950'
      : card === 'TO'
        ? 'bg-court-ink text-court-bg'
        : 'bg-[linear-gradient(135deg,#facc15_50%,#dc2626_50%)] text-neutral-950';
  return (
    <span
      title={CARD_NAME[card]}
      className={`inline-grid shrink-0 place-items-center rounded-[3px] px-0.5 font-display leading-none font-bold shadow-[0_1px_2px_rgb(0_0_0/0.4)] ${box} ${tone}`}
    >
      {card}
    </span>
  );
}

/** The cards (and time-out) of one side of a match, in the order given; nothing if none. */
export function CardMarks({ cards, size = 'sm' }: { cards: MatchCard[]; size?: 'sm' | 'md' }) {
  if (cards.length === 0) return null;
  return (
    <span
      role="img"
      aria-label={`Tarjetas: ${cards.map((card) => CARD_NAME[card]).join(', ')}`}
      className="inline-flex shrink-0 items-center gap-0.5"
    >
      {cards.map((card, index) => (
        <CardChip key={index} card={card} size={size} />
      ))}
    </span>
  );
}

/** «En vivo», with its pulsing dot (still when motion is reduced). */
export function LiveMark({
  text = 'En vivo',
  inverse = false,
}: {
  text?: string;
  inverse?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
        inverse ? 'bg-white text-court-ball-deep' : 'bg-court-ball-deep text-white'
      }`}
    >
      <span className="relative flex size-2">
        <span
          className={`live-pulse absolute inline-flex size-full rounded-full opacity-0 ${
            inverse ? 'bg-court-ball' : 'bg-white'
          }`}
        />
        <span
          className={`relative inline-flex size-2 rounded-full ${inverse ? 'bg-court-ball' : 'bg-white'}`}
        />
      </span>
      {text}
    </span>
  );
}

/** A section of a page: its title, an optional action at the right, and its content. */
export function PortalSection({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3.5">
      <div className="flex items-end justify-between gap-3">
        <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-court-ink">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Nothing to show yet: what it is and what comes. */
export function PortalEmpty({
  icon: Icon,
  title,
  text,
  children,
}: {
  icon: LucideIcon;
  title: string;
  text?: string;
  children?: ReactNode;
}) {
  return (
    <div className="court-card flex flex-col items-center gap-3 rounded-2xl border px-6 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-xl bg-court-blue/15 text-court-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.06)] ring-1 ring-court-accent/25 ring-inset">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <p className="font-display text-lg font-semibold tracking-[-0.015em] text-court-ink">
        {title}
      </p>
      {text && <p className="max-w-sm text-sm text-court-muted">{text}</p>}
      {children}
    </div>
  );
}

/**
 * The light behind one side of a live scoreboard (useBoardSide gives its counters): the winner's
 * fill, sweeping in when the match ends in front of you, and a flash each time the side wins a
 * point. `place`: where the layers sit (position and corners); `winTone`: the winner's fill.
 */
export function SideGlow({
  won,
  ended,
  scored,
  place = 'inset-y-0 -inset-x-3 rounded-xl',
  winTone = 'bg-court-win-soft',
}: {
  won: boolean;
  ended: number;
  scored: number;
  place?: string;
  winTone?: string;
}) {
  return (
    <>
      {won && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -z-20 ${place} ${winTone} ${ended > 0 ? 'win-sweep' : ''}`}
        />
      )}
      {scored > 0 && (
        <span
          key={scored}
          aria-hidden="true"
          className={`point-flash pointer-events-none absolute -z-10 ${place}`}
        />
      )}
    </>
  );
}

/**
 * A side's name, and its league's code after it (`stacked`: under it, and the name wraps
 * instead of being cut, for narrow columns and long doubles).
 */
export function SideName({
  name,
  code,
  strong = false,
  muted = false,
  stacked = false,
}: {
  name: string;
  code: string | null;
  strong?: boolean;
  muted?: boolean;
  stacked?: boolean;
}) {
  return (
    <span
      className={stacked ? 'flex min-w-0 flex-col gap-0.5' : 'flex min-w-0 items-baseline gap-1.5'}
    >
      <span
        className={`${stacked ? 'text-pretty break-words' : 'truncate'} ${
          strong ? 'font-semibold text-court-ink' : ''
        } ${muted ? 'text-court-muted' : 'text-court-ink'}`}
      >
        {name}
      </span>
      {code && (
        <span className={`${stacked ? '' : 'shrink-0 '}text-xs text-court-muted`}>{code}</span>
      )}
    </span>
  );
}

/** A loading state of the public pages. */
export function PortalLoading({ label }: { label: string }) {
  return (
    <div className="grid min-h-[50svh] place-items-center" role="status">
      <span className="flex flex-col items-center gap-3 text-sm text-court-muted">
        <span className="size-8 rounded-full border-4 border-court-line border-t-court-blue motion-safe:animate-spin" />
        {label}
      </span>
    </div>
  );
}

/**
 * A header's photo (the sport's), in colour: behind everything of its parent, which must be
 * `relative isolate` and darken it where text goes over it. It fades in once loaded (the dark
 * surface holds its place meanwhile). `faded`: grey and dimmer (a tournament that is over).
 * `zoom`: it grows a little inside its frame while the pointer is over its card (`group`).
 */
export function PortalPhoto({
  src,
  lazy = false,
  faded = false,
  zoom = false,
}: {
  src: string;
  lazy?: boolean;
  faded?: boolean;
  zoom?: boolean;
}) {
  return (
    <>
      <span aria-hidden="true" className="absolute inset-0 -z-20 bg-court-raise" />
      <img
        src={src}
        alt=""
        aria-hidden="true"
        decoding="async"
        loading={lazy ? 'lazy' : undefined}
        // Already in the cache (the card seen in the list): shown at once, so a view
        // transition into this header finds the photo there.
        ref={(img) => {
          if (img?.complete) img.dataset.loaded = '';
        }}
        onLoad={(event) => {
          event.currentTarget.dataset.loaded = '';
        }}
        className={`absolute inset-0 -z-10 size-full object-cover opacity-0 transition-[opacity,scale] duration-500 ease-out ${
          faded ? 'grayscale data-loaded:opacity-50' : 'data-loaded:opacity-100'
        } ${zoom ? 'group-hover:scale-[1.03]' : ''}`}
      />
    </>
  );
}

/**
 * Tenis de mesa: the orange ball crosses its parent once, bouncing twice on its bottom edge
 * (the table: its parent's bottom edge), with its shadow (the page's one moment, when it
 * opens). Its parent must be `relative overflow-hidden`; nothing shows under reduced motion.
 */
export function CourtRally() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0">
      <span className="court-rally relative block w-full">
        <span className="court-rally-shadow absolute top-0 left-0 block h-1 w-4 -translate-y-0.5 rounded-full bg-court-deep/60 blur-[1px]" />
        <span className="court-rally-ball absolute bottom-0 left-0 block size-4 rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffd9bf,var(--color-court-ball)_55%,#b4430a)] shadow-[0_2px_6px_rgb(11_31_58/0.35)]" />
      </span>
    </span>
  );
}
