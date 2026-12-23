import { CalendarClock } from 'lucide-react';
import { useState } from 'react';
import {
  categoryLabel,
  dayText,
  MODALITY_LABEL,
  MODALITY_ORDER,
} from '../../features/portal/format.ts';
import { byWhen, tournamentMatches } from '../../features/portal/matches.ts';
import { MatchRow } from '../../features/portal/MatchRow.tsx';
import { ROW_CARD, ROW_COLUMNS } from '../../features/portal/rowColumns.ts';
import { PortalEmpty } from '../../features/portal/PortalParts.tsx';
import { ScheduleGrid } from '../../features/portal/ScheduleGrid.tsx';
import { timeSlots } from '../../features/portal/scheduleSlots.ts';
import { filterChip } from '../../features/portal/filterChip.ts';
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
 * Programación of a tournament's public page: the program, day by day (today first, when the
 * tournament is on), by time (its hour big, «Ahora» while one of its matches is on air), each
 * match at its table with how it is going; on a wide screen, a grid of times by tables. For one
 * modality and then one of its categories, or only what is still to play.
 */
export function PortalSchedulePage() {
  const { competitions, liveTables } = usePortal();
  const [chosenDay, setChosenDay] = useState<string | null>(null);
  // The modality first, then a category of it (when the tournament plays more than one).
  const [modality, setModality] = useState('');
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
  const withMatches = competitions.filter((entry) =>
    scheduled.some((match) => match.competition.name === entry.name),
  );
  const modalities = MODALITY_ORDER.filter((entry) =>
    withMatches.some((competitionEntry) => competitionEntry.modality === entry),
  );
  // Only one modality: no need to choose it.
  const chosenModality = modalities.length === 1 ? modalities[0] : modality;
  const categories = withMatches.filter(
    (entry) => chosenModality !== '' && entry.modality === chosenModality,
  );
  // The matches of the modality and category chosen: only their days can be opened (the
  // others stay, locked). The day shown is the one chosen while it has some of them; else
  // today, else the day of the first one still to play, else their first day.
  const chosenMatches = scheduled.filter(
    (match) =>
      (chosenModality === '' || match.competition.modality === chosenModality) &&
      (competition === '' || match.competition.name === competition),
  );
  const openDays = new Set(chosenMatches.map(dayOf));
  const firstOpen = chosenMatches.toSorted(byWhen).find((match) => !match.summary.finished);
  const day =
    chosenDay !== null && openDays.has(chosenDay)
      ? chosenDay
      : openDays.has(now)
        ? now
        : firstOpen
          ? dayOf(firstOpen)
          : (days.find((entry) => openDays.has(entry)) ?? days[0]);
  const shown = chosenMatches
    .filter((match) => dayOf(match) === day && (!pendingOnly || !match.summary.finished))
    .toSorted(byWhen);
  const select =
    'min-w-0 rounded-xl border border-court-line bg-court-surface px-3 py-2 text-sm text-court-ink focus:border-court-blue focus:outline-none disabled:opacity-50';

  return (
    <div className="flex flex-col gap-5">
      <div className="sticky top-(--portal-top) z-10 -mx-4 flex flex-col gap-3 edge-fade bg-court-bg/95 [--edge:rgb(6_10_20/0.95)] px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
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
                disabled={!openDays.has(entry)}
                title={openDays.has(entry) ? undefined : 'Sin partidos de lo elegido este día'}
                onClick={() => {
                  setChosenDay(entry);
                }}
                className={filterChip(entry === day)}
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
          {modalities.length > 1 && (
            <label className="flex min-w-0 items-center gap-2 text-sm">
              <span className="sr-only">Modalidad</span>
              <select
                value={modality}
                onChange={(event) => {
                  setModality(event.target.value);
                  setCompetition('');
                }}
                className={select}
              >
                <option value="">Todas las modalidades</option>
                {modalities.map((entry) => (
                  <option key={entry} value={entry}>
                    {MODALITY_LABEL[entry]}
                  </option>
                ))}
              </select>
            </label>
          )}
          {/* Its categories once a modality is chosen. */}
          <label className="flex min-w-0 items-center gap-2 text-sm">
            <span className="sr-only">Categoría</span>
            <select
              value={competition}
              disabled={categories.length === 0}
              onChange={(event) => {
                setCompetition(event.target.value);
              }}
              className={select}
            >
              <option value="">
                {chosenModality === '' ? 'Elige la modalidad' : 'Todas las categorías'}
              </option>
              {categories.map((entry) => (
                <option key={entry.name} value={entry.name}>
                  {categoryLabel(entry)}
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
        <>
          {/* Up to a wide screen: hour by hour, its matches under it (two columns from lg). */}
          <div className="flex flex-col gap-6 xl:hidden">
            {timeSlots(shown, liveTables).map((slot) => (
              <section key={slot.time ?? 'sin-hora'} className="flex flex-col gap-2.5">
                <div className="flex items-center gap-3">
                  <h2
                    className={`font-poster leading-none text-court-ink tabular-nums ${
                      slot.time ? 'text-3xl' : 'text-xl'
                    }`}
                  >
                    {slot.time ?? 'Sin hora'}
                  </h2>
                  {slot.live && (
                    <span className="rounded-full bg-court-ball-deep px-2.5 py-0.5 text-xs font-semibold text-white">
                      Ahora
                    </span>
                  )}
                </div>
                <div className={ROW_CARD}>
                  <ul className={ROW_COLUMNS}>
                    {slot.matches.map((match) => (
                      <MatchRow
                        key={match.key}
                        match={match}
                        table={liveTables.get(match.key)}
                        lead="table"
                      />
                    ))}
                  </ul>
                </div>
              </section>
            ))}
          </div>
          <div className="hidden min-w-0 xl:block">
            <ScheduleGrid matches={shown} />
          </div>
        </>
      )}
    </div>
  );
}
