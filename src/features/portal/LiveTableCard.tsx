import { Check, ChevronRight, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { BoardView, LiveMatchView, Side } from '../../api/broadcast.ts';
import { useLiveBoard } from '../live/useLiveBoard.ts';
import { keyLabel } from './format.ts';
import { tablePath, watchUrl } from './links.ts';
import { CardMarks, LiveMark, ScoreTile, SideName } from './PortalParts.tsx';
import { ScoreMoment } from './ScoreMoment.tsx';
import { useRiseCount } from './useChangeCount.ts';
import { usePortal } from './usePortal.ts';

/**
 * One side of the match on the table: who, who serves, the sets played and the score. A point
 * won lights the side up for a moment, and the numbers that change drop in; the winner's side
 * stays green (filling from the left when the match ends in front of you).
 */
function SideRow({ match, side, compact }: { match: LiveMatchView; side: Side; compact: boolean }) {
  const { state } = match;
  const other: Side = side === 0 ? 1 : 0;
  const won = state.finished && state.winner === side;
  const serving = !state.finished && state.server?.side === side;
  const code = match.delegations?.[side] ?? '';
  const total = state.sets.reduce((sum, set) => sum + set[side], 0) + state.points[side];
  const scored = useRiseCount(total);
  const ended = useRiseCount(state.finished ? 1 : 0);
  return (
    <div className="relative isolate -mx-2 flex items-center gap-2.5 rounded-lg px-2 py-0.5">
      {won && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 -z-20 rounded-lg bg-court-win-soft ${ended > 0 ? 'win-sweep' : ''}`}
        />
      )}
      {scored > 0 && (
        <span
          key={scored}
          aria-hidden="true"
          className="point-flash pointer-events-none absolute inset-0 -z-10 rounded-lg"
        />
      )}
      <span
        aria-label={serving ? 'Saca' : undefined}
        className={`size-2.5 shrink-0 rounded-full ${serving ? 'bg-court-ball' : 'bg-transparent'}`}
      />
      <span className="flex min-w-0 flex-1 items-center gap-1.5">
        <SideName name={match.players[side].join(' / ')} code={code || null} strong={won} />
        <CardMarks cards={state.cards[side]} />
      </span>
      {won && <Check className="size-4 shrink-0 text-court-win-text" aria-label="Ganó" />}
      {!compact && (
        <span className="hidden gap-1 sm:flex" aria-label="Sets jugados">
          {state.sets.map((set, index) => (
            <span
              key={index}
              className={`w-6 text-center text-sm tabular-nums ${
                set[side] > set[other] ? 'font-semibold text-court-ink' : 'text-court-muted'
              }`}
            >
              {set[side]}
            </span>
          ))}
        </span>
      )}
      <ScoreTile value={state.setsWon[side]} tone={won ? 'win' : 'blue'} label="Sets" live />
      {!state.finished && (
        <ScoreTile value={state.points[side]} tone="ball" size="md" label="Puntos" live />
      )}
    </div>
  );
}

/**
 * A table on the public page: the match on it, as it goes (by the table's stream: every point
 * shows at once), and its video on YouTube when it has one (also compact). `compact`: without the sets played
 * (the summary of Inicio). It opens the table's own page. Drawn as a TV scoreboard: the names
 * and the numbers on a dark board, an orange line on top while the match is being played.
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
      className={`relative flex flex-col overflow-hidden rounded-2xl border border-court-line bg-linear-to-b from-court-raise to-court-surface transition hover:border-court-blue/50 has-[a:first-child:active]:scale-[0.985] ${className}`}
    >
      {status === 'live' && (
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-court-ball/0 via-court-ball to-court-ball/0"
        />
      )}
      <Link
        to={tablePath(code, view.table)}
        className="group flex flex-1 flex-col focus-visible:bg-court-raise"
      >
        <header className="relative flex items-center justify-between gap-2 overflow-hidden px-4 pt-3 pb-1">
          {match && <ScoreMoment match={match} />}
          <h3 className="flex items-center gap-1 font-poster text-xl tracking-wide text-court-ink uppercase">
            Mesa {view.table}
            <ChevronRight
              className="size-4 text-court-muted transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </h3>
          {status === 'live' ? (
            <LiveMark text="En juego" />
          ) : (
            status && <span className="text-xs font-semibold text-court-muted">{status}</span>
          )}
        </header>
        {match ? (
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
              <SideRow match={match} side={0} compact={compact} />
              <SideRow match={match} side={1} compact={compact} />
            </div>
          </div>
        ) : (
          <p className="px-4 py-6 text-sm text-court-muted">Sin partido en este momento.</p>
        )}
      </Link>
      {view.youtube && (
        <a
          href={watchUrl(view.youtube)}
          target="_blank"
          rel="noreferrer"
          className="mt-auto flex items-center justify-center gap-2 border-t border-court-line px-4 py-2.5 text-sm font-semibold text-court-accent hover:bg-court-raise active:bg-court-raise"
        >
          <ExternalLink className="size-4" aria-hidden="true" />
          Ver la transmisión en YouTube
        </a>
      )}
    </article>
  );
}
