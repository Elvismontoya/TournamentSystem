import { Check, ExternalLink } from 'lucide-react';
import type { BoardView, LiveMatchView, Side } from '../../api/broadcast.ts';
import { useLiveBoard } from '../live/useLiveBoard.ts';
import { keyLabel } from './format.ts';
import { LiveMark, ScoreTile, SideName } from './PortalParts.tsx';

const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;

/** One side of the match on the table: who, who serves, the sets played and the score. */
function SideRow({ match, side, compact }: { match: LiveMatchView; side: Side; compact: boolean }) {
  const { state } = match;
  const other: Side = side === 0 ? 1 : 0;
  const won = state.finished && state.winner === side;
  const serving = !state.finished && state.server?.side === side;
  const code = match.delegations?.[side] ?? '';
  return (
    <div className="flex items-center gap-2.5">
      <span
        aria-label={serving ? 'Saca' : undefined}
        className={`size-2.5 shrink-0 rounded-full ${serving ? 'bg-court-ball' : 'bg-transparent'}`}
      />
      <span className="min-w-0 flex-1">
        <SideName name={match.players[side].join(' / ')} code={code || null} strong={won} />
      </span>
      {won && <Check className="size-4 shrink-0 text-court-win" aria-label="Ganó" />}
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
      <ScoreTile value={state.setsWon[side]} tone={won ? 'win' : 'blue'} label="Sets" />
      {!state.finished && (
        <ScoreTile value={state.points[side]} tone="ball" size="md" label="Puntos" />
      )}
    </div>
  );
}

/**
 * A table on the public page: the match on it, as it goes (by the table's stream: every point
 * shows at once), and its video on YouTube when it has one. `compact`: without the sets played
 * (the summary of Inicio).
 */
export function LiveTableCard({ board, compact = false }: { board: BoardView; compact?: boolean }) {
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
    <article className="flex flex-col overflow-hidden rounded-2xl border border-court-line bg-court-surface">
      <header className="flex items-center justify-between gap-2 border-b border-court-line px-4 py-2.5">
        <h3 className="font-poster text-xl tracking-wide text-court-deep uppercase">
          Mesa {view.table}
        </h3>
        {status === 'live' ? (
          <LiveMark text="En juego" />
        ) : (
          status && <span className="text-xs font-semibold text-court-muted">{status}</span>
        )}
      </header>
      {match ? (
        <div className="flex flex-col gap-3 px-4 py-3.5">
          <p className="text-xs text-court-muted">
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
          <div className="flex flex-col gap-2">
            <SideRow match={match} side={0} compact={compact} />
            <SideRow match={match} side={1} compact={compact} />
          </div>
        </div>
      ) : (
        <p className="px-4 py-6 text-sm text-court-muted">Sin partido en este momento.</p>
      )}
      {view.youtube && !compact && (
        <a
          href={watchUrl(view.youtube)}
          target="_blank"
          rel="noreferrer"
          className="mt-auto flex items-center justify-center gap-2 border-t border-court-line px-4 py-2.5 text-sm font-semibold text-court-blue hover:bg-court-bg"
        >
          <ExternalLink className="size-4" aria-hidden="true" />
          Ver la transmisión en YouTube
        </a>
      )}
    </article>
  );
}
