import type { MatchSchedule, ScheduleView } from '../../api/types.ts';

// How a match's schedule reads: on the cards ("sáb 5 dic · 09:30 · Mesa 2") and on the printed
// sheets (each part on its own).

const dayFormat = new Intl.DateTimeFormat('es', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const shortDayFormat = new Intl.DateTimeFormat('es', {
  day: '2-digit',
  month: '2-digit',
  timeZone: 'UTC',
});

/** "sáb 5 dic" from "2026-12-05". */
export function dayText(date: string): string {
  return dayFormat.format(new Date(`${date}T00:00:00Z`)).replaceAll('.', '');
}

/** "05/12" from "2026-12-05" (for the printed sheets' small boxes). */
export function shortDayText(date: string): string {
  return shortDayFormat.format(new Date(`${date}T00:00:00Z`));
}

/**
 * Every part that is set, joined: "sáb 5 dic · 09:30 · Mesa 2" (only the start time, also when
 * it comes from the program's time row; null when nothing is set).
 */
export function scheduleText(schedule: MatchSchedule | ScheduleView | null): string | null {
  if (!schedule) return null;
  const parts = [
    schedule.date === null ? null : dayText(schedule.date),
    schedule.time,
    schedule.table === null ? null : `Mesa ${String(schedule.table)}`,
  ].filter((part) => part !== null);
  return parts.length > 0 ? parts.join(' · ') : null;
}
