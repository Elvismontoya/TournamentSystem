import { useEffect, useState } from 'react';
import type { LiveMatchView, Side } from '../../api/broadcast.ts';
import type { MatchCard } from '../../api/types.ts';
import {
  OVERLAY_MARGIN,
  OVERLAY_SCALE,
  overlayStyle,
  type OverlayCorner,
  type OverlayDesign,
} from './overlayDesign.ts';

// The broadcast overlay's scoreboard, drawn with the tournament's design (overlayDesign.ts):
// in its corner of the video, at its size, in its colours. A tab on top tells the moment (set
// point, match point, final; else the phase); a row per side with its name, delegation and who
// serves, then the sets won and the points of the set. Its sizes are in rem: the overlay page
// makes 1rem a 120th of the source's width (index.css, html.overlay-page); the editor's preview
// draws it on a 120rem-wide stage, scaled down.

const SIDES = [0, 1] as const;

/** How long a card or a time-out stays on screen. */
const NOTICE_MS = 7000;

const CARD_TEXT: Record<MatchCard, string> = {
  A: 'Tarjeta amarilla',
  AR1: 'Amarilla y roja · 1 punto',
  AR2: 'Amarilla y roja · 2 puntos',
  TO: 'Tiempo muerto',
};

/** A card's colours: yellow; yellow and red; the time-out in white. */
const CARD_CHIP: Record<MatchCard, string> = {
  A: 'bg-yellow-400',
  AR1: 'bg-linear-to-r from-yellow-400 from-50% to-red-500 to-50%',
  AR2: 'bg-linear-to-r from-yellow-400 from-50% to-red-500 to-50%',
  TO: 'bg-white ring-1 ring-black/20',
};

/** The edges each corner sits on, what it grows from, and how its parts line up. */
const CORNER: Record<
  OverlayCorner,
  { vertical: 'top' | 'bottom'; horizontal: 'left' | 'right'; row: string; right: boolean }
> = {
  'bottom-left': { vertical: 'bottom', horizontal: 'left', row: 'items-end', right: false },
  'bottom-right': {
    vertical: 'bottom',
    horizontal: 'right',
    row: 'flex-row-reverse items-end',
    right: true,
  },
  'top-left': { vertical: 'top', horizontal: 'left', row: 'items-start', right: false },
  'top-right': {
    vertical: 'top',
    horizontal: 'right',
    row: 'flex-row-reverse items-start',
    right: true,
  },
};

const other = (side: Side): Side => (side === 0 ? 1 : 0);

const sideName = (match: LiveMatchView, side: Side) => match.players[side].join(' / ');

/** `side` wins the set with the next point. */
function atSetPoint(match: LiveMatchView, side: Side): boolean {
  const { points } = match.state;
  const next = points[side] + 1;
  return next >= match.rules.gamePoints && next - points[other(side)] >= match.rules.winMargin;
}

/** What the tab says: the moment of the match, or else its phase. */
function moment(match: LiveMatchView): string {
  const { state, rules } = match;
  if (state.finished) return 'Final';
  const toWin = Math.ceil(rules.bestOf / 2);
  // The won set stays as it ended until the next one starts (or the match is ended).
  if (state.setOver !== null) {
    return state.setsWon[state.setOver] + 1 >= toWin
      ? 'Final'
      : `Fin del set ${String(state.sets.length + 1)}`;
  }
  if (state.started) {
    if (SIDES.some((side) => atSetPoint(match, side) && state.setsWon[side] + 1 >= toWin)) {
      return 'Punto de partido';
    }
    if (SIDES.some((side) => atSetPoint(match, side))) return 'Punto de set';
  }
  return match.phase || match.competition || 'En vivo';
}

export function OverlayScoreboard({
  match,
  design,
  stage = false,
}: {
  match: LiveMatchView;
  design: OverlayDesign;
  /** Drawn on the editor's preview (inside its stage), not over the whole page. */
  stage?: boolean;
}) {
  const notice = useNotice(match);
  const tab = moment(match);
  const corner = CORNER[design.corner];
  const rounded = design.shape === 'rounded';
  // The corner under the tab stays square: the tab grows out of it.
  let body = rounded ? 'rounded-[0.5rem]' : '';
  if (rounded && design.showMoment) {
    body = corner.right
      ? 'rounded-tl-[0.5rem] rounded-b-[0.5rem]'
      : 'rounded-tr-[0.5rem] rounded-b-[0.5rem]';
  }
  const margin = OVERLAY_MARGIN[design.margin];

  return (
    <div
      style={{
        ...overlayStyle(design),
        scale: String(OVERLAY_SCALE[design.size]),
        transformOrigin: `${corner.vertical} ${corner.horizontal}`,
        [corner.vertical]: margin,
        [corner.horizontal]: margin,
      }}
      className={`${stage ? 'absolute' : 'fixed'} ${corner.row} flex gap-[0.75rem] font-sans antialiased`}
    >
      {/* Keyed by match: the next one enters with its own strip. */}
      <div
        key={match.id}
        className={`flex animate-enter flex-col ${corner.right ? 'items-end' : 'items-start'}`}
      >
        {design.showMoment && (
          // Keyed by its text: a new moment (set point…) slides in.
          <div
            key={tab}
            className={`ov-tab flex animate-notice items-center gap-[0.5rem] ${rounded ? 'rounded-t-[0.5rem]' : ''} px-[0.95rem] py-[0.3rem] text-[0.8rem] font-semibold tracking-[0.14em] uppercase motion-reduce:animate-none`}
          >
            {/* Live: a dot that breathes; over: none. */}
            {!match.state.finished && (
              <span aria-hidden="true" className="ov-live size-[0.45rem] rounded-full bg-current" />
            )}
            {tab}
          </div>
        )}

        <div className={`ov-frame flex ${corner.right ? 'flex-row-reverse' : ''} ${body}`}>
          {/* The accent bar on the outer edge. */}
          {design.showAccentBar && (
            <span aria-hidden="true" className="ov-bar w-[0.3rem] shrink-0" />
          )}
          <div className="flex flex-col">
            {match.teams && match.encounterScore && (
              <div className="ov-row ov-line flex items-stretch border-b">
                <span className="flex min-w-0 flex-1 items-center gap-[0.6rem] px-[1rem] py-[0.35rem] text-[0.95rem] font-semibold tracking-[0.06em] uppercase">
                  <span className="truncate">{match.teams[0]}</span>
                  <span className="ov-faint">vs</span>
                  <span className="truncate">{match.teams[1]}</span>
                </span>
                <span className="ov-sets grid min-w-[6.4rem] place-items-center px-[0.6rem] text-[1.1rem] font-bold tabular-nums">
                  {match.encounterScore[0]} – {match.encounterScore[1]}
                </span>
              </div>
            )}
            {SIDES.map((side) => (
              <SideRow key={side} match={match} side={side} design={design} />
            ))}
          </div>
        </div>
      </div>

      {notice && design.showCards && (
        <div
          key={notice.at}
          className={`ov-row ov-frame mb-[0.2rem] flex animate-notice items-center gap-[0.85rem] ${rounded ? 'rounded-[0.5rem]' : ''} py-[0.65rem] pr-[1.2rem] pl-[0.85rem]`}
        >
          <span
            aria-hidden="true"
            className={`h-[2.1rem] w-[1.5rem] rotate-[-6deg] rounded-[0.2rem] shadow-[0_0.2rem_0.6rem_rgb(0_0_0/0.35)] ${CARD_CHIP[notice.card]}`}
          />
          <span className="flex flex-col gap-[0.15rem]">
            <span className="text-[0.75rem] font-semibold tracking-[0.12em] uppercase ov-soft">
              {CARD_TEXT[notice.card]}
            </span>
            <span className="text-[1.15rem] leading-tight font-semibold">
              {sideName(match, notice.side)}
            </span>
          </span>
        </div>
      )}
    </div>
  );
}

/**
 * The last card or time-out, shown for a few seconds when it is given (not the ones there
 * already when the overlay opens; not again when a later one is undone).
 */
function useNotice(match: LiveMatchView) {
  const last = match.lastCard;
  const [seenAt, setSeenAt] = useState(last?.at ?? '');
  const [notice, setNotice] = useState<{ at: string; side: Side; card: MatchCard } | null>(null);
  if (last && last.at > seenAt) {
    setSeenAt(last.at);
    setNotice({ at: last.at, side: last.side, card: last.card });
  }

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => {
      setNotice(null);
    }, NOTICE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [notice]);

  // Undone while on screen: it goes.
  return notice && last?.at === notice.at ? notice : null;
}

function SideRow({
  match,
  side,
  design,
}: {
  match: LiveMatchView;
  side: Side;
  design: OverlayDesign;
}) {
  const { state } = match;
  const serving = state.server?.side === side;
  const lost = state.winner !== null && state.winner !== side;
  const delegation = design.showDelegations ? (match.delegations?.[side] ?? '') : '';
  const cards = design.showCards ? state.cards[side] : [];
  const name =
    design.nameFont === 'condensed'
      ? 'font-poster text-[1.65rem] font-normal tracking-[0.02em]'
      : 'text-[1.45rem] font-semibold tracking-[0.01em]';

  return (
    <div className={`ov-row flex h-[3.2rem] items-stretch ${side === 1 ? 'ov-line border-t' : ''}`}>
      <span
        className={`flex max-w-[30rem] min-w-[18rem] flex-1 items-center gap-[0.65rem] pr-[1rem] ${design.showServe ? 'pl-[0.55rem]' : 'pl-[1rem]'} ${
          lost ? 'ov-soft' : ''
        }`}
      >
        {/* Who serves the next point: a ball before the name (the slot stays when not). */}
        {design.showServe && (
          <span className="grid w-[1rem] shrink-0 place-items-center">
            {serving && (
              <span
                aria-label="saca"
                className="size-[0.6rem] rounded-full bg-(--ov-serve) shadow-[0_0_0.7rem_var(--ov-serve)]"
              />
            )}
          </span>
        )}
        <span
          className={`min-w-0 flex-1 truncate leading-none ${name} ${design.uppercase ? 'uppercase' : ''}`}
        >
          {match.players[side].map((player, index) => (
            <span key={index}>
              {index > 0 && <span className="ov-faint font-normal"> / </span>}
              {player}
            </span>
          ))}
        </span>
        {cards.length > 0 && (
          <span className="flex shrink-0 gap-[0.2rem]" aria-label="Tarjetas">
            {cards.map((card, index) => (
              <span
                key={index}
                title={CARD_TEXT[card]}
                className={`h-[1.1rem] w-[0.78rem] rounded-[0.15rem] shadow-[0_0.1rem_0.3rem_rgb(0_0_0/0.3)] ${CARD_CHIP[card]}`}
              />
            ))}
          </span>
        )}
        {/* The delegation, where a flag would go. */}
        {delegation && (
          <span className="ov-chip ov-line max-w-[7rem] shrink-0 truncate rounded-[0.3rem] border px-[0.45rem] py-[0.12rem] text-[0.75rem] font-bold tracking-[0.08em] uppercase">
            {delegation}
          </span>
        )}
      </span>

      {/* Once over: every set's score, the side's won ones bright. */}
      {state.finished &&
        !state.walkover &&
        design.showSetScores &&
        state.sets.map((set, index) => (
          <span
            key={index}
            className={`grid w-[2.4rem] place-items-center text-[1.25rem] font-semibold tabular-nums ${
              set[side] > set[other(side)] ? '' : 'ov-faint'
            }`}
          >
            {set[side]}
          </span>
        ))}
      {state.walkover && (
        <span className="grid w-[3.6rem] place-items-center text-[0.95rem] font-bold tracking-[0.06em]">
          {state.winner === side ? 'W.O.' : ''}
        </span>
      )}

      <span className="ov-sets grid w-[2.8rem] place-items-center text-[1.5rem] font-bold tabular-nums">
        {state.setsWon[side]}
      </span>
      {!state.finished && (
        <span className="ov-points grid w-[3.7rem] place-items-center overflow-hidden font-poster text-[2.1rem] leading-none tabular-nums">
          {/* Keyed by the score: each point drops in. */}
          <span key={state.points[side]} className="animate-score motion-reduce:animate-none">
            {state.points[side]}
          </span>
        </span>
      )}
    </div>
  );
}
