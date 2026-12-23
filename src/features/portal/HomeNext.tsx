import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { publicPath } from '../../api/public.ts';
import { competitionLabel, dayText, sideOf } from './format.ts';
import { growInto, MATCH_HERO } from './heroTransition.ts';
import { matchPath } from './links.ts';
import type { MatchSide, PortalMatch } from './matches.ts';
import { PortalSection } from './PortalParts.tsx';
import { ROW_CARD } from './rowColumns.ts';
import { usePortal } from './usePortal.ts';

/** How many of the next matches Inicio lists (the rest are in Programación). */
const SHOWN = 5;

/** Today, as the program writes its dates (YYYY-MM-DD, the visitor's own day). */
const today = () => new Intl.DateTimeFormat('en-CA').format(new Date());

const sideName = (side: MatchSide) =>
  'participant' in side ? sideOf(side.participant).name : side.note;

/** One of the next matches: its table big at the left, who plays and where it belongs. */
function NextRow({ match }: { match: PortalMatch }) {
  const { code } = usePortal();
  const table = match.schedule?.table ?? null;
  return (
    <li>
      <Link
        to={matchPath(code, match.key)}
        viewTransition
        onClick={growInto(MATCH_HERO)}
        className="group flex items-center gap-4 px-4 py-3 transition-colors hover:bg-court-blue/10 active:bg-court-raise"
      >
        <span className="flex w-11 shrink-0 flex-col">
          <span className="text-xs leading-tight text-court-muted">Mesa</span>
          <span className="font-poster text-3xl leading-none text-court-ink tabular-nums">
            {table ?? '–'}
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-court-ink">
            {sideName(match.sides[0])} – {sideName(match.sides[1])}
          </span>
          <span className="block truncate text-xs text-court-muted">
            {competitionLabel(match.competition)} · {match.phase}
          </span>
        </span>
        <ChevronRight
          className="size-4 shrink-0 text-court-muted transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </Link>
    </li>
  );
}

/**
 * Inicio, «Siguen a las 11:40»: the matches still to be played that share the program's next
 * time (`matches`, in order of play: those of that time first), each with its table. Nothing
 * when no match to be played has a time.
 */
export function HomeNext({ matches }: { matches: PortalMatch[] }) {
  const { code } = usePortal();
  const first = matches.find((match) => match.schedule?.time);
  if (!first?.schedule?.time) return null;
  const { date, time } = first.schedule;
  const next = matches.filter(
    (match) => match.schedule?.time === time && match.schedule.date === date,
  );
  const shown = next.slice(0, SHOWN);
  const title =
    date && date !== today() ? `Siguen el ${dayText(date)} a las ${time}` : `Siguen a las ${time}`;
  return (
    <PortalSection
      title={title}
      action={
        <Link
          to={`${publicPath(code)}/horario`}
          className="text-sm font-semibold text-court-accent hover:underline"
        >
          Programación
        </Link>
      }
    >
      <div className={ROW_CARD}>
        <ul className="divide-y divide-court-line">
          {shown.map((match) => (
            <NextRow key={match.key} match={match} />
          ))}
        </ul>
        {next.length > shown.length && (
          <Link
            to={`${publicPath(code)}/horario`}
            className="block border-t border-court-line px-4 py-2.5 text-center text-sm font-semibold text-court-accent hover:bg-court-blue/10"
          >
            {next.length - shown.length} más a esa hora en la programación
          </Link>
        )}
      </div>
    </PortalSection>
  );
}
