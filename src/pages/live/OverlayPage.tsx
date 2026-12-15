import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import type { LiveMatchView, Side } from '../../api/broadcast.ts';
import type { MatchCard } from '../../api/types.ts';
import { useLiveBoard } from '../../features/live/useLiveBoard.ts';

// The broadcast overlay of a table (an OBS browser source, 1920×1080 or any 16:9 size): the
// live scoreboard on the lower left, over the video, in teal. A tab on top tells the moment
// (set point, match point, final; else the phase); a row per side with its name, delegation
// and who serves, then the sets won and the points of the set. See-through around it; sized by
// the source's width (index.css, html.overlay-page). Nothing shows while the table has no match.

const SIDES = [0, 1] as const;

/** How long a card or a time-out stays on screen. */
const NOTICE_MS = 7000;

/** The strip's teal: the tab, the rows, the sets column and the points column (lighter). */
const TEAL = {
  tab: 'bg-[#1f8d82]',
  row: 'bg-[#0b4a4f]/95',
  sets: 'bg-[#0f6567]',
  points: 'bg-[#13827e]',
} as const;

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
  TO: 'bg-white',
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

export function OverlayPage() {
  const { code = '' } = useParams();
  const live = useLiveBoard(code);

  // See-through page, sized by the source's width (only while the overlay is open).
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('overlay-page');
    return () => {
      root.classList.remove('overlay-page');
    };
  }, []);

  useEffect(() => {
    document.title = live.board ? `Marcador · Mesa ${String(live.board.table)}` : 'Marcador';
  }, [live.board]);

  if (live.status !== 'live' || !live.board.current) return null;
  return <Scoreboard match={live.board.current} />;
}

function Scoreboard({ match }: { match: LiveMatchView }) {
  const notice = useNotice(match);
  const tab = moment(match);

  return (
    <div className="fixed bottom-[3rem] left-[3rem] flex items-end gap-[0.75rem] font-sans text-white">
      {/* Keyed by match: the next one enters with its own strip. */}
      <div key={match.id} className="flex animate-enter flex-col items-start">
        {/* Keyed by its text: a new moment (set point…) slides in. */}
        <div
          key={tab}
          className={`${TEAL.tab} animate-notice rounded-t-[0.3rem] px-[1.1rem] py-[0.2rem] text-[1rem] font-medium tracking-wide motion-reduce:animate-none`}
        >
          {tab}
        </div>

        <div className="overflow-hidden rounded-tr-[0.3rem] rounded-b-[0.3rem] shadow-[0_0.5rem_2rem_rgb(0_0_0/0.4)]">
          {match.teams && match.encounterScore && (
            <div className={`flex items-stretch ${TEAL.row} border-b border-white/10`}>
              <span className="flex min-w-0 flex-1 items-center gap-[0.6rem] px-[0.9rem] py-[0.3rem] text-[1.05rem] font-medium uppercase">
                <span className="truncate">{match.teams[0]}</span>
                <span className="text-white/50">vs</span>
                <span className="truncate">{match.teams[1]}</span>
              </span>
              <span
                className={`${TEAL.sets} grid min-w-[5.6rem] place-items-center px-[0.6rem] text-[1.15rem] font-semibold tabular-nums`}
              >
                {match.encounterScore[0]} – {match.encounterScore[1]}
              </span>
            </div>
          )}
          {SIDES.map((side) => (
            <SideRow key={side} match={match} side={side} />
          ))}
        </div>
      </div>

      {notice && (
        <div
          key={notice.at}
          className={`${TEAL.row} mb-[0.2rem] flex animate-notice items-center gap-[0.75rem] rounded-[0.3rem] px-[1rem] py-[0.65rem] shadow-[0_0.5rem_2rem_rgb(0_0_0/0.4)]`}
        >
          <span
            aria-hidden="true"
            className={`h-[2rem] w-[1.45rem] rounded-[0.18rem] ${CARD_CHIP[notice.card]}`}
          />
          <span className="flex flex-col">
            <span className="text-[1.05rem] font-semibold">{CARD_TEXT[notice.card]}</span>
            <span className="text-[0.9rem] text-white/75">{sideName(match, notice.side)}</span>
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

function SideRow({ match, side }: { match: LiveMatchView; side: Side }) {
  const { state } = match;
  const serving = state.server?.side === side;
  const lost = state.winner !== null && state.winner !== side;
  const delegation = match.delegations?.[side] ?? '';
  const cards = state.cards[side];

  return (
    <div className={`flex h-[3rem] items-stretch ${TEAL.row} ${lost ? 'text-white/55' : ''}`}>
      <span className="flex min-w-[17rem] max-w-[30rem] flex-1 items-center gap-[0.7rem] pr-[0.9rem] pl-[0.9rem]">
        <span className="min-w-0 flex-1 truncate text-[1.6rem] leading-none">
          {match.players[side].map((player, index) => (
            <span key={index}>
              {index > 0 && <span className="text-white/45"> / </span>}
              <span
                className={
                  match.rules.doubles && serving && state.server?.player !== index
                    ? 'text-white/70'
                    : ''
                }
              >
                {player}
              </span>
            </span>
          ))}
        </span>
        {cards.length > 0 && (
          <span className="flex shrink-0 gap-[0.18rem]" aria-label="Tarjetas">
            {cards.map((card, index) => (
              <span
                key={index}
                title={CARD_TEXT[card]}
                className={`h-[1.05rem] w-[0.75rem] rounded-[0.1rem] ${CARD_CHIP[card]}`}
              />
            ))}
          </span>
        )}
        {/* The delegation, where a flag would go. */}
        {delegation && (
          <span className="max-w-[7rem] shrink-0 truncate rounded-[0.2rem] bg-white/15 px-[0.4rem] py-[0.15rem] text-[0.8rem] font-semibold tracking-wide uppercase">
            {delegation}
          </span>
        )}
        {/* Who serves the next point. */}
        <span
          aria-label={serving ? 'saca' : undefined}
          className={`size-[0.55rem] shrink-0 rounded-full ${serving ? 'bg-[#f4eeb0]' : 'bg-transparent'}`}
        />
      </span>

      {/* Once over: every set's score, the side's won ones bright. */}
      {state.finished &&
        !state.walkover &&
        state.sets.map((set, index) => (
          <span
            key={index}
            className={`grid w-[2.6rem] place-items-center text-[1.35rem] tabular-nums ${
              set[side] > set[other(side)] ? 'text-white' : 'text-white/45'
            }`}
          >
            {set[side]}
          </span>
        ))}
      {state.walkover && (
        <span className="grid w-[3.6rem] place-items-center text-[1rem] font-semibold">
          {state.winner === side ? 'W.O.' : ''}
        </span>
      )}

      <span
        className={`${TEAL.sets} grid w-[2.9rem] place-items-center text-[1.8rem] tabular-nums`}
      >
        {state.setsWon[side]}
      </span>
      {!state.finished && (
        <span
          className={`${TEAL.points} grid w-[3.3rem] place-items-center overflow-hidden text-[1.8rem] tabular-nums`}
        >
          {/* Keyed by the score: each point drops in. */}
          <span key={state.points[side]} className="animate-score motion-reduce:animate-none">
            {state.points[side]}
          </span>
        </span>
      )}
    </div>
  );
}
