import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { competitionLabel, sideOf } from './format.ts';
import { growInto, MATCH_HERO } from './heroTransition.ts';
import { matchPath } from './links.ts';
import type { MatchSide, PortalMatch } from './matches.ts';
import { cellItems, timeSlots } from './scheduleSlots.ts';
import { usePortal } from './usePortal.ts';

const sideName = (side: MatchSide) =>
  'participant' in side ? sideOf(side.participant).name : side.note;

/** «En vivo», «W.O.», «Fin», or nothing (still to play). */
function statusOf(match: PortalMatch, live: boolean): string | null {
  if (live) return 'En vivo';
  if (!match.summary.finished) return null;
  return match.summary.walkover ? 'W.O.' : 'Fin';
}

/**
 * A match in its cell of the program: its competition and phase, how it is, both sides and
 * the sets each one won. On air, in the table's blue. It opens the match (growing into it).
 */
function ScheduleCard({ match, live }: { match: PortalMatch; live: boolean }) {
  const { code } = usePortal();
  const { summary } = match;
  const status = statusOf(match, live);
  return (
    <Link
      to={matchPath(code, match.key)}
      viewTransition
      onClick={growInto(MATCH_HERO)}
      className={`block rounded-xl p-3 transition active:scale-[0.985] ${
        live
          ? 'bg-linear-to-b from-court-blue to-court-deep text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.2)]'
          : 'court-card border hover:border-court-blue/50 hover:[--card-fill:var(--color-court-raise)]'
      }`}
    >
      <span
        className={`flex items-baseline justify-between gap-2 text-xs ${
          live ? 'text-white/80' : 'text-court-muted'
        }`}
      >
        <span className="min-w-0 truncate">{competitionLabel(match.competition)}</span>
        {status && (
          <span className={`shrink-0 font-semibold ${live ? 'text-white' : ''}`}>{status}</span>
        )}
      </span>
      <span className={`block truncate text-xs ${live ? 'text-white/80' : 'text-court-muted'}`}>
        {match.phase}
      </span>
      <span className="mt-2 flex flex-col gap-1">
        {([0, 1] as const).map((side) => {
          const winner = summary.finished && summary.winner === side;
          const loser = summary.finished && summary.winner !== null && !winner;
          const tone = live ? 'text-white' : loser ? 'text-court-muted' : 'text-court-ink';
          return (
            <span key={side} className="flex items-center gap-2">
              <span
                className={`min-w-0 flex-1 truncate ${winner || live ? 'font-semibold' : ''} ${tone}`}
              >
                {sideName(match.sides[side])}
              </span>
              {summary.started && !match.summary.walkover && (
                <span className={`font-poster text-lg leading-none tabular-nums ${tone}`}>
                  {summary.sets[side]}
                </span>
              )}
            </span>
          );
        })}
      </span>
    </Link>
  );
}

/**
 * A whole group given to one table at one time: folded, its name and how many matches it has
 * (and how many are over); opened, each match on a line, to its page.
 */
function GroupCard({
  matches,
  open,
  onToggle,
}: {
  matches: PortalMatch[];
  open: boolean;
  onToggle: () => void;
}) {
  const { code, liveTables } = usePortal();
  const [first] = matches;
  const played = matches.filter((match) => match.summary.finished).length;
  const live = matches.some((match) => liveTables.has(match.key));
  return (
    <div className="overflow-hidden court-card rounded-xl border">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex w-full items-center gap-2 p-3 text-left transition-colors hover:bg-court-blue/10"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs text-court-muted">
            {competitionLabel(first.competition)}
          </span>
          <span className="block truncate font-semibold text-court-ink">
            {first.phase} · {matches.length} partidos
          </span>
          <span className="flex items-center gap-1.5 text-xs text-court-muted">
            {live && (
              <span className="flex items-center gap-1 font-bold text-court-ball uppercase">
                <span className="live-blink size-1.5 rounded-full bg-court-ball" />
                En vivo
              </span>
            )}
            {played} de {matches.length} jugados
          </span>
        </span>
        <ChevronDown
          className={`size-4 shrink-0 text-court-muted transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      {open && (
        <ul className="divide-y divide-court-line border-t border-court-line">
          {matches.map((match) => {
            const status = statusOf(match, liveTables.has(match.key));
            const { summary } = match;
            return (
              <li key={match.key}>
                <Link
                  to={matchPath(code, match.key)}
                  viewTransition
                  onClick={growInto(MATCH_HERO)}
                  className="flex items-center gap-2 px-3 py-2 text-sm transition-colors hover:bg-court-blue/10"
                >
                  <span className="min-w-0 flex-1 truncate text-court-ink">
                    {sideName(match.sides[0])} – {sideName(match.sides[1])}
                  </span>
                  {summary.started && !summary.walkover && (
                    <span className="shrink-0 font-poster text-base leading-none text-court-ink tabular-nums">
                      {summary.sets[0]}–{summary.sets[1]}
                    </span>
                  )}
                  {status && (
                    <span
                      className={`shrink-0 text-xs font-semibold ${
                        status === 'En vivo' ? 'text-court-ball' : 'text-court-muted'
                      }`}
                    >
                      {status}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/**
 * Programación on a wide screen: the day's program as a grid, its times down and its tables
 * across (only the tables with matches that day), each match in its cell; a group given whole
 * to a table, folded in one card; the matches without a table on a line of their own under
 * their time, and those without a time at the end. It scrolls sideways by itself when the
 * tables don't fit (the time stays in sight), never the page.
 */
export function ScheduleGrid({ matches }: { matches: PortalMatch[] }) {
  const { liveTables } = usePortal();
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const slots = timeSlots(matches, liveTables);
  const tables = [
    ...new Set(
      matches
        .map((match) => match.schedule?.table ?? null)
        .filter((table): table is number => table !== null),
    ),
  ].toSorted((a, b) => a - b);
  const toggle = (key: string) => {
    setOpened((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };
  const cell = (slotKey: string, entries: PortalMatch[]) =>
    cellItems(entries).map((item) =>
      item.kind === 'match' ? (
        <ScheduleCard
          key={item.match.key}
          match={item.match}
          live={liveTables.has(item.match.key)}
        />
      ) : (
        <GroupCard
          key={item.key}
          matches={item.matches}
          open={opened.has(`${slotKey}|${item.key}`)}
          onToggle={() => {
            toggle(`${slotKey}|${item.key}`);
          }}
        />
      ),
    );

  return (
    <div className="overflow-x-auto overscroll-x-contain pb-2">
      <div
        className="grid"
        style={{
          // No table that day: one column for the matches without one.
          gridTemplateColumns:
            tables.length > 0
              ? `5.5rem repeat(${String(tables.length)}, minmax(15rem, 1fr))`
              : '5.5rem minmax(0, 1fr)',
        }}
      >
        <span className="sticky left-0 z-10 bg-court-bg" />
        {tables.map((table) => (
          <span
            key={table}
            className="px-1.5 pb-3 font-poster text-2xl leading-none tracking-wide text-court-ink uppercase"
          >
            Mesa {table}
          </span>
        ))}
        {slots.map((slot) => {
          const slotKey = slot.time ?? 'sin-hora';
          const unassigned = slot.matches.filter((match) => match.schedule?.table == null);
          return (
            <div key={slotKey} className="contents">
              <div className="sticky left-0 z-10 flex flex-col items-start gap-1.5 border-t border-court-line bg-court-bg py-3 pr-3">
                <span
                  className={`font-poster leading-none text-court-ink tabular-nums ${
                    slot.time ? 'text-3xl' : 'text-lg'
                  }`}
                >
                  {slot.time ?? 'Sin hora'}
                </span>
                {slot.live && (
                  <span className="rounded-full bg-court-ball-deep px-2 py-0.5 text-xs font-semibold text-white">
                    Ahora
                  </span>
                )}
              </div>
              {tables.map((table) => (
                <div
                  key={table}
                  className="flex flex-col gap-2 border-t border-court-line px-1.5 py-3"
                >
                  {cell(
                    `${slotKey}|${String(table)}`,
                    slot.matches.filter((match) => match.schedule?.table === table),
                  )}
                </div>
              ))}
              {unassigned.length > 0 && (
                <>
                  <span className="sticky left-0 z-10 bg-court-bg" />
                  <div className="flex flex-col gap-2 px-1.5 pb-3" style={{ gridColumn: '2 / -1' }}>
                    <span className="text-xs font-semibold text-court-muted">Sin mesa</span>
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-2">
                      {cell(`${slotKey}|sin-mesa`, unassigned)}
                    </div>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
