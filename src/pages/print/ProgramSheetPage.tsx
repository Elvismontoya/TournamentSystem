import { useOutletContext } from 'react-router-dom';
import { dayTitle, programEvents } from '../../features/program/events.ts';
import { ProgramGrid } from '../../features/program/ProgramGrid.tsx';
import { SHEET_FILL } from '../../features/print/sheetStyles.ts';
import { dateRangeText } from '../../features/tournament/settingsText.ts';
import type { Tournament } from '../../features/tournament/useTournament.ts';
import { Sheet } from './PrintLayout.tsx';

// The event's program on paper: one landscape A4 page per day, with the tournament on top, the
// day's grid (every category) and the legend of the event codes in it.

export function ProgramSheetPage() {
  const { data } = useOutletContext<Tournament>();
  const days = data.program.days.toSorted((a, b) => a.date.localeCompare(b.date));
  const events = programEvents(data);
  const dates = dateRangeText(data.settings);

  return (
    <>
      {days.map((day) => {
        // The legend only has the categories played that day.
        const used = new Set(
          day.rows.flatMap((row) => Object.values(row.cells).map((item) => item?.competition)),
        );
        const dayEvents = events.filter((event) => used.has(event.key));
        return (
          <Sheet key={day.id} landscape>
            <div
              className={`mb-3 flex items-end justify-between gap-4 border-2 border-black ${SHEET_FILL} px-3 py-2`}
            >
              <div>
                <p className="text-[16px] font-bold uppercase">{data.name}</p>
                <p className="text-[10px] uppercase">
                  {[dates, data.settings.location].filter(Boolean).join(' - ')}
                </p>
              </div>
              <p className="text-[18px] font-bold">{dayTitle(day.date)}</p>
            </div>
            <ProgramGrid day={day} tables={data.settings.tables} events={dayEvents} />
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[10px]">
              {dayEvents.map((event) => (
                <li key={event.key} className="flex items-center gap-1.5">
                  <span
                    className="inline-block size-3 border border-black/40"
                    style={{ backgroundColor: event.color }}
                  />
                  <b>{event.code}</b> {event.key}
                </li>
              ))}
            </ul>
          </Sheet>
        );
      })}
    </>
  );
}
