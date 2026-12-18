import { ChevronRight, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { competitionLabel, dayText, setsText, sideOf } from './format.ts';
import { matchPath, watchUrl } from './links.ts';
import type { MatchSide, PortalMatch } from './matches.ts';
import { LiveMark, ScoreTile, SideName } from './PortalParts.tsx';
import { usePortal } from './usePortal.ts';

/** One side of a listed match: who (or why nobody yet) and the sets they won. */
function SideLine({
  side,
  sets,
  started,
  winner,
  loser,
  marked,
}: {
  side: MatchSide;
  sets: number;
  started: boolean;
  winner: boolean;
  loser: boolean;
  /** The player looked for plays on this side. */
  marked: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className={`min-w-0 flex-1 ${marked ? 'rounded bg-court-ball/10 px-1 -mx-1' : ''}`}>
        {'participant' in side ? (
          <SideName {...sideOf(side.participant)} strong={winner || marked} muted={loser} />
        ) : (
          <span className="text-sm text-court-muted italic">{side.note}</span>
        )}
      </span>
      {started && <ScoreTile value={sets} size="sm" tone={winner ? 'win' : 'light'} />}
    </div>
  );
}

/**
 * A match in a list by time (Horario, a player's page): when and on which table, its
 * competition and phase, both sides and how it went: on air now, its sets, or still to play.
 * It opens the match's own page. While it isn't over, the video of its table (the one it is
 * on now, else the one it is scheduled on) when that table is broadcast on YouTube.
 */
export function MatchRow({
  match,
  table,
  showDay = false,
  marked = [false, false],
}: {
  match: PortalMatch;
  /** The table it is on now, if it is being played. */
  table: number | undefined;
  /** Also the day (a list of several days). */
  showDay?: boolean;
  /** The sides of the player looked for (highlighted). */
  marked?: [boolean, boolean];
}) {
  const { code, boards } = usePortal();
  const { summary, schedule } = match;
  const videoTable = summary.finished ? null : (table ?? schedule?.table ?? null);
  const youtube = boards.find((board) => board.table === videoTable)?.youtube ?? null;
  const winner = summary.finished ? summary.winner : null;
  const sets = setsText(match.result, summary);
  return (
    <li>
      <Link
        to={matchPath(code, match.key)}
        className="group flex gap-3 px-4 py-3 transition-colors hover:bg-court-bg focus-visible:bg-court-bg sm:gap-4"
      >
        <div className="flex w-16 shrink-0 flex-col items-center gap-0.5 pt-0.5 text-center">
          {showDay && schedule?.date && (
            <span className="text-[11px] text-court-muted">{dayText(schedule.date)}</span>
          )}
          <span className="font-poster text-xl leading-none text-court-deep tabular-nums">
            {schedule?.time ?? '—'}
          </span>
          {schedule?.table != null && (
            <span className="text-[11px] font-semibold text-court-blue">Mesa {schedule.table}</span>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <p className="truncate text-xs text-court-muted">
            {competitionLabel(match.competition)} · {match.phase}
          </p>
          <SideLine
            side={match.sides[0]}
            sets={summary.sets[0]}
            started={summary.started}
            winner={winner === 0}
            loser={winner === 1}
            marked={marked[0]}
          />
          <SideLine
            side={match.sides[1]}
            sets={summary.sets[1]}
            started={summary.started}
            winner={winner === 1}
            loser={winner === 0}
            marked={marked[1]}
          />
          <div className="text-xs text-court-muted">
            {table !== undefined ? (
              <LiveMark text={`En vivo · Mesa ${String(table)}`} />
            ) : summary.finished ? (
              (sets ?? 'Terminado')
            ) : (
              'Por jugar'
            )}
          </div>
        </div>
        <ChevronRight
          className="size-4 shrink-0 self-center text-court-muted transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </Link>
      {youtube && videoTable !== null && (
        // Apart from the row's link (a link can't hold another), lined up with its content.
        <div className="-mt-1 pr-4 pb-3 pl-[5.75rem] sm:pl-24">
          <a
            href={watchUrl(youtube)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-court-surface px-3 py-1 text-xs font-semibold text-court-blue ring-1 ring-court-line transition-colors hover:bg-court-bg"
          >
            <ExternalLink className="size-3.5" aria-hidden="true" />
            Ver la mesa {videoTable} en YouTube
          </a>
        </div>
      )}
    </li>
  );
}
