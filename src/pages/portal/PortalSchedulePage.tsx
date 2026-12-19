import { CalendarClock } from 'lucide-react';
import { useState } from 'react';
import { competitionLabel, dayText } from '../../features/portal/format.ts';
import { byWhen, tournamentMatches } from '../../features/portal/matches.ts';
import { MatchRow } from '../../features/portal/MatchRow.tsx';
import { PortalEmpty } from '../../features/portal/PortalParts.tsx';
import { useCenterChosen } from '../../features/portal/useCenterChosen.ts';
import { usePortal } from '../../features/portal/usePortal.ts';

/** Today in Colombia (YYYY-MM-DD): the tournament's days are local. */
const today = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());

/** The matches without a day (only a time or a table) go under this tab. */
const NO_DAY = 'sin-dia';

/** "Sáb 5 dic": a day's tab, its first letter up. */
const dayTab = (iso: string) => {
  const text = dayText(iso);
  return text.charAt(0).toLocaleUpperCase('es') + text.slice(1);
};

/**
 * Horario of a tournament's public page: the program, day by day (today first, when the
 * tournament is on), each match at its time and table with how it is going; for one
 * competition, or only what is still to play.
 */
export function PortalSchedulePage() {
  const { competitions, liveTables } = usePortal();
  const [chosenDay, setChosenDay] = useState<string | null>(null);
  const [competition, setCompetition] = useState('');
  const [pendingOnly, setPendingOnly] = useState(false);
  // The day shown is centered among the tabs when the page opens and when another is chosen.
  const dayTabs = useCenterChosen<HTMLDivElement>(chosenDay);

  const scheduled = tournamentMatches(competitions).filter(
    (match) => match.schedule && (match.schedule.date ?? match.schedule.time) !== null,
  );
  if (scheduled.length === 0) {
    return (
      <PortalEmpty
        icon={CalendarClock}
        title="La programación todavía no está publicada"
        text="Cuando la organización asigne horarios y mesas, aquí verás cada partido."
      />
    );
  }

  const dayOf = (match: (typeof scheduled)[number]) => match.schedule?.date ?? NO_DAY;
  const days = [...new Set(scheduled.map(dayOf))].toSorted();
  const now = today();
  const firstOpen = scheduled.toSorted(byWhen).find((match) => !match.summary.finished);
  const day =
    chosenDay !== null && days.includes(chosenDay)
      ? chosenDay
      : days.includes(now)
        ? now
        : firstOpen
          ? dayOf(firstOpen)
          : (days[0] ?? NO_DAY);
  const shown = scheduled
    .filter(
      (match) =>
        dayOf(match) === day &&
        (competition === '' || match.competition.name === competition) &&
        (!pendingOnly || !match.summary.finished),
    )
    .toSorted(byWhen);
  const withMatches = competitions.filter((entry) =>
    scheduled.some((match) => match.competition.name === entry.name),
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="sticky top-0 z-10 -mx-4 md:top-[49px] flex flex-col gap-3 edge-fade bg-court-bg/95 [--edge:rgb(6_10_20/0.95)] px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        {days.length > 1 && (
          <div
            ref={dayTabs}
            role="tablist"
            aria-label="Días"
            className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0"
          >
            {days.map((entry) => (
              <button
                key={entry}
                type="button"
                role="tab"
                aria-selected={entry === day}
                onClick={() => {
                  setChosenDay(entry);
                }}
                className={`shrink-0 rounded-xl px-3.5 py-2 text-sm font-semibold transition active:scale-[0.97] ${
                  entry === day
                    ? 'bg-court-ink text-court-bg'
                    : 'bg-court-surface text-court-ink ring-1 ring-court-line hover:ring-court-blue/60'
                }`}
              >
                {entry === NO_DAY ? 'Sin día' : dayTab(entry)}
                {entry === now && (
                  <span className="ml-1.5 text-xs font-normal opacity-80">hoy</span>
                )}
              </button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex min-w-0 items-center gap-2 text-sm">
            <span className="sr-only">Competencia</span>
            <select
              value={competition}
              onChange={(event) => {
                setCompetition(event.target.value);
              }}
              className="min-w-0 rounded-xl border border-court-line bg-court-surface px-3 py-2 text-sm text-court-ink focus:border-court-blue focus:outline-none"
            >
              <option value="">Todas las competencias</option>
              {withMatches.map((entry) => (
                <option key={entry.name} value={entry.name}>
                  {competitionLabel(entry)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-court-ink">
            <input
              type="checkbox"
              checked={pendingOnly}
              onChange={(event) => {
                setPendingOnly(event.target.checked);
              }}
              className="size-4 accent-court-blue"
            />
            Solo por jugar
          </label>
        </div>
      </div>

      {shown.length === 0 ? (
        <PortalEmpty
          icon={CalendarClock}
          title={pendingOnly ? 'No queda nada por jugar este día' : 'No hay partidos este día'}
        />
      ) : (
        <ul className="divide-y divide-court-line overflow-hidden rounded-2xl border border-court-line bg-court-surface">
          {shown.map((match) => (
            <MatchRow key={match.key} match={match} table={liveTables.get(match.key)} />
          ))}
        </ul>
      )}
    </div>
  );
}
