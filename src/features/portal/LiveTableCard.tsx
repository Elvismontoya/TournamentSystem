import { Check, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { BoardView, LiveMatchView, Side } from '../../api/broadcast.ts';
import { useLiveBoard } from '../live/useLiveBoard.ts';
import { keyLabel } from './format.ts';
import { tablePath } from './links.ts';
import { LiveCourt } from './LiveCourt.tsx';
import { CardMarks, LiveMark, ScoreTile, SideGlow, SideName } from './PortalParts.tsx';
import { ScoreMoment } from './ScoreMoment.tsx';
import { useBoardSide } from './useBoardSide.ts';
import { usePortal } from './usePortal.ts';
import { watchState } from './watch.ts';
import { WatchButton } from './WatchButton.tsx';

/**
 * One side of the match on the table, in a row (the compact card): who, who serves, and the
 * sets and points. A point won lights the side up for a moment, and the numbers that change
 * drop in; the winner's side stays green (filling from the left when the match ends in front of
 * you).
 */
function SideRow({ match, side }: { match: LiveMatchView; side: Side }) {
  const { state } = match;
  const { won, serving, scored, ended } = useBoardSide(match, side);
  const code = match.delegations?.[side] ?? '';
  return (
    <div className="relative isolate -mx-2 flex items-center gap-2.5 rounded-lg px-2 py-0.5">
      <SideGlow won={won} ended={ended} scored={scored} place="inset-0 rounded-lg" />
      <span
        aria-label={serving ? 'Saca' : undefined}
        className={`size-2.5 shrink-0 rounded-full ${serving ? 'bg-court-ball' : 'bg-transparent'}`}
      />
      <span className="flex min-w-0 flex-1 items-center gap-1.5">
        <SideName name={match.players[side].join(' / ')} code={code || null} strong={won} />
        <CardMarks cards={state.cards[side]} />
      </span>
      {won && <Check className="size-4 shrink-0 text-court-win-text" aria-label="Ganó" />}
      <ScoreTile value={state.setsWon[side]} tone={won ? 'win' : 'blue'} label="Sets" live />
      {!state.finished && (
        <ScoreTile value={state.points[side]} tone="ball" size="md" label="Puntos" live />
      )}
    </div>
  );
}

/**
 * A table on the public page: the match on it, as it goes (by the table's stream: every point
 * shows at once), and its video on YouTube when it has one (also compact), its button in the
 * header where the state would be (its red says it is on). The whole card opens the
 * table's own page (its title's link covers it; the video's button stays over it). Drawn on the table itself (LiveCourt: each side's points on its half, the sets
 * under it); `compact` (the summary of Inicio): the two sides in rows, with their sets and
 * points named over the numbers. An orange line on top while the match is being played.
 */
export function LiveTableCard({
  board,
  compact = false,
  className = '',
}: {
  board: BoardView;
  compact?: boolean;
  className?: string;
}) {
  const { code } = usePortal();
  const live = useLiveBoard(board.code);
  const view = live.status === 'live' ? live.board : board;
  const match = view.current;
  const status = !match
    ? null
    : match.state.finished
      ? 'Terminado'
      : match.state.started
        ? 'live'
        : 'Por empezar';

  return (
    <article
      data-flip={board.table}
      className={`group relative flex flex-col overflow-hidden rounded-2xl border border-court-line bg-linear-to-b from-court-raise to-court-surface transition hover:border-court-blue/50 has-[[data-card-link]:active]:scale-[0.985] has-[[data-card-link]:focus-visible]:border-court-blue ${className}`}
    >
      {status === 'live' && (
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-court-ball/0 via-court-ball to-court-ball/0"
        />
      )}
      <div className="flex flex-1 flex-col">
        <header className="flex min-h-12 items-center justify-between gap-2 px-4 pt-3 pb-1">
          {/* The point's moment over the header (not the card: the title's link covers that). */}
          {match && (
            <span className="pointer-events-none absolute inset-x-0 top-0 z-20 h-12 overflow-hidden">
              <ScoreMoment match={match} />
            </span>
          )}
          <span className="flex min-w-0 items-center gap-2">
            <h3 className="font-poster text-xl tracking-wide text-court-ink uppercase">
              <Link
                to={tablePath(code, view.table)}
                data-card-link
                className="flex items-center gap-1 outline-none after:absolute after:inset-0 after:z-10 after:content-['']"
              >
                Mesa {view.table}
                <ChevronRight
                  className="size-4 text-court-muted transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </h3>
            {view.youtube && status && status !== 'live' && (
              <span className="truncate text-xs font-semibold text-court-muted">{status}</span>
            )}
          </span>
          {view.youtube ? (
            <WatchButton
              video={view.youtube}
              state={watchState(match)}
              size="sm"
              label="Ver en YouTube"
              className="relative z-20"
            />
          ) : status === 'live' ? (
            <LiveMark text="En juego" />
          ) : (
            status && <span className="text-xs font-semibold text-court-muted">{status}</span>
          )}
        </header>
        {match && !compact && (
          <>
            <p className="truncate px-4 pb-3 text-xs text-court-muted">
              {keyLabel(match.competition)} · {match.phase}
            </p>
            <LiveCourt match={match} />
          </>
        )}
        {match && compact && (
          <div className="flex flex-col gap-2.5 px-4 pb-4">
            <p className="truncate text-xs text-court-muted">
              {keyLabel(match.competition)} · {match.phase}
            </p>
            {match.teams && match.encounterScore && (
              <p className="text-sm font-semibold text-court-ink">
                {match.teams[0]}{' '}
                <span className="tabular-nums">
                  {match.encounterScore[0]}–{match.encounterScore[1]}
                </span>{' '}
                {match.teams[1]}
              </p>
            )}
            <div className="flex flex-col gap-1.5 rounded-xl bg-court-bg/80 p-2.5 ring-1 ring-white/5">
              {/* What the tiles count, over them. */}
              <div
                aria-hidden="true"
                className="-mb-0.5 flex justify-end gap-2.5 text-xs font-semibold text-court-muted"
              >
                <span className="w-10 text-center">Sets</span>
                {!match.state.finished && <span className="w-10 text-center">Puntos</span>}
              </div>
              <SideRow match={match} side={0} />
              <SideRow match={match} side={1} />
            </div>
          </div>
        )}
        {!match && (
          <p className="px-4 py-6 text-sm text-court-muted">Sin partido en este momento.</p>
        )}
      </div>
    </article>
  );
}
