import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Side } from '../../api/broadcast.ts';
import { competitionLabel, dayText, sideOf } from './format.ts';
import { matchPath } from './links.ts';
import type { MatchSide, PortalMatch } from './matches.ts';
import { growInto, MATCH_HERO } from './heroTransition.ts';
import { CardMarks } from './PortalParts.tsx';
import { usePortal } from './usePortal.ts';
import { watchState } from './watch.ts';
import { WatchButton } from './WatchButton.tsx';

/**
 * One side of a listed match, on one line: who (or why nobody yet) and their cards, the points
 * of each set (on a wider screen) and the sets won. The winner stands out, the loser fades; a live match
 * counts in orange.
 */
function SideLine({
  side,
  match,
  index,
  live,
  marked,
}: {
  side: MatchSide;
  match: PortalMatch;
  index: Side;
  live: boolean;
  /** The player looked for plays on this side. */
  marked: boolean;
}) {
  const { summary, result } = match;
  const other: Side = index === 0 ? 1 : 0;
  const winner = summary.finished && summary.winner === index;
  const loser = summary.finished && summary.winner === other;
  // The sets entered (an encounter counts matches, not sets: no points per set).
  const sets = match.encounter
    ? []
    : result.sets.filter((set): set is [number, number] => set[0] !== null && set[1] !== null);
  return (
    <div className="flex items-center gap-3">
      <span
        className={`flex min-w-0 flex-1 items-baseline gap-1.5 ${
          marked ? '-mx-1 rounded bg-court-ball/15 px-1' : ''
        }`}
      >
        {'participant' in side ? (
          <>
            <span
              className={`truncate ${
                winner || marked
                  ? 'font-semibold text-court-ink'
                  : loser
                    ? 'text-court-muted'
                    : 'text-court-ink'
              }`}
            >
              {sideOf(side.participant).name}
            </span>
            {sideOf(side.participant).code && (
              <span className="shrink-0 text-xs text-court-muted">
                {sideOf(side.participant).code}
              </span>
            )}
          </>
        ) : (
          <span className="text-sm text-court-muted italic">{side.note}</span>
        )}
        <span className="self-center">
          <CardMarks cards={match.cards[index]} />
        </span>
      </span>
      {sets.length > 0 && (
        <span className="hidden gap-0.5 sm:flex" aria-hidden="true">
          {sets.map((set, at) => (
            <span
              key={at}
              className={`w-6 text-center text-xs tabular-nums ${
                set[index] > set[other] ? 'font-semibold text-court-ink' : 'text-court-muted'
              }`}
            >
              {set[index]}
            </span>
          ))}
        </span>
      )}
      <span
        className={`w-6 text-right font-poster text-lg leading-none tabular-nums ${
          !summary.started
            ? 'text-court-muted/40'
            : live
              ? 'text-court-ball'
              : winner
                ? 'text-court-ink'
                : 'text-court-muted'
        }`}
      >
        {summary.started ? summary.sets[index] : '–'}
      </span>
    </div>
  );
}

/**
 * A match in a list, as a live-scores app shows it: on the left how it is (on air now and on
 * which table, over, or its time and table), then both sides with each set and the sets won.
 * `context`: `full` names its competition and phase over the sides (a list of several
 * competitions), `phase` only its phase (a list under its competition's header). It opens the
 * match's own page. While it isn't over, the video of its table (the one it is on now, else
 * the one it is scheduled on) when that table is broadcast on YouTube. `lead`: `table` puts
 * only its table on the left (a list already headed by its time: Programación), and whether
 * it is on air or over goes over its score.
 */
export function MatchRow({
  match,
  table,
  showDay = false,
  marked = [false, false],
  context = 'full',
  lead = 'when',
}: {
  match: PortalMatch;
  /** The table it is on now, if it is being played. */
  table: number | undefined;
  /** Also the day (a list of several days). */
  showDay?: boolean;
  /** The sides of the player looked for (highlighted). */
  marked?: [boolean, boolean];
  context?: 'full' | 'phase';
  lead?: 'when' | 'table';
}) {
  const { code, boards } = usePortal();
  const { summary, schedule } = match;
  const live = table !== undefined;
  const videoTable = summary.finished ? null : (table ?? schedule?.table ?? null);
  const videoBoard = boards.find((board) => board.table === videoTable);
  const youtube = videoBoard?.youtube ?? null;
  return (
    <li className="relative">
      {live && (
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-0.5 bg-court-ball" />
      )}
      {/* Tapped, the row grows into the match's header (heroTransition). */}
      <Link
        to={matchPath(code, match.key)}
        viewTransition
        onClick={growInto(MATCH_HERO)}
        className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-court-raise focus-visible:bg-court-raise active:bg-court-raise"
      >
        {/* How it is: live, over, or when and where (or only where: its time heads the list). */}
        <div className="flex w-16 shrink-0 flex-col items-start gap-0.5">
          {lead === 'table' ? (
            <>
              <span className="text-xs leading-tight text-court-muted">Mesa</span>
              <span
                className={`font-poster text-2xl leading-none tabular-nums ${
                  live ? 'text-court-ball' : 'text-court-ink'
                }`}
              >
                {table ?? schedule?.table ?? '–'}
              </span>
            </>
          ) : live ? (
            <>
              <span className="flex items-center gap-1 text-xs font-bold text-court-ball uppercase">
                <span className="live-blink size-1.5 rounded-full bg-court-ball" />
                En vivo
              </span>
              <span className="text-xs font-semibold text-court-ink">Mesa {table}</span>
            </>
          ) : summary.finished ? (
            <>
              <span className="text-xs font-semibold text-court-muted">
                {summary.walkover ? 'W.O.' : 'Fin'}
              </span>
              {showDay && schedule?.date && (
                <span className="text-xs text-court-muted">{dayText(schedule.date)}</span>
              )}
            </>
          ) : (
            <>
              {showDay && schedule?.date && (
                <span className="text-xs text-court-muted">{dayText(schedule.date)}</span>
              )}
              <span className="font-poster text-lg leading-none text-court-ink tabular-nums">
                {schedule?.time ?? '—'}
              </span>
              {schedule?.table != null && (
                <span className="text-xs font-semibold text-court-accent">
                  Mesa {schedule.table}
                </span>
              )}
            </>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="flex items-baseline justify-between gap-2 text-xs text-court-muted">
            <span className="min-w-0 truncate">
              {context === 'full'
                ? `${competitionLabel(match.competition)} · ${match.phase}`
                : match.phase}
            </span>
            {lead === 'table' && live && (
              <span className="flex shrink-0 items-center gap-1 font-bold tracking-wide text-court-ball uppercase">
                <span className="live-blink size-1.5 rounded-full bg-court-ball" />
                En vivo
              </span>
            )}
            {lead === 'table' && !live && summary.finished && (
              <span className="shrink-0 font-semibold">{summary.walkover ? 'W.O.' : 'Fin'}</span>
            )}
          </p>
          <SideLine side={match.sides[0]} match={match} index={0} live={live} marked={marked[0]} />
          <SideLine side={match.sides[1]} match={match} index={1} live={live} marked={marked[1]} />
        </div>
        <ChevronRight
          className="size-4 shrink-0 text-court-muted transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </Link>
      {youtube && videoTable !== null && (
        // Apart from the row's link (a link can't hold another), lined up with its sides.
        <div className="-mt-1 pr-4 pb-3 pl-[5.75rem]">
          {/* In red only while this match is the one on the table (another one: plain). */}
          <WatchButton
            video={youtube}
            state={live ? watchState(videoBoard?.current) : 'quiet'}
            size="sm"
            label={`Ver la mesa ${String(videoTable)} en YouTube`}
          />
        </div>
      )}
    </li>
  );
}
