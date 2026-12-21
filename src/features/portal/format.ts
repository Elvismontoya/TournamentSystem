// How the public page writes things: competitions, schedules, set scores, participants.
import {
  participantName,
  type CategoryView,
  type MatchResult,
  type MatchSummary,
  type MatchCard,
  type Participant,
  type PlayedModality,
  type ScheduleView,
} from '../../api/types.ts';
import { delegationCodeOf } from '../participants/delegations.ts';

/** What each card the umpire shows is called. */
export const CARD_NAME: Record<MatchCard, string> = {
  A: 'Amarilla',
  AR1: 'Amarilla/Roja (1 punto)',
  AR2: 'Amarilla/Roja (2 puntos)',
  TO: 'Tiempo fuera',
};

/** The modalities in the order the public page lists them, and their short names. */
export const MODALITY_ORDER: PlayedModality[] = [
  'Individual',
  'Dobles',
  'Dobles mixtos',
  'Equipos',
];
export const MODALITY_LABEL: Record<PlayedModality, string> = {
  Individual: 'Individual',
  Dobles: 'Dobles',
  'Dobles mixtos': 'Mixtos',
  Equipos: 'Equipos',
};

/** A competition once its modality is known: "U15 Femenino", "Mayores", "U13". */
export const categoryLabel = (competition: Pick<CategoryView, 'category' | 'division'>) =>
  competition.division === 'Mixto'
    ? competition.category
    : `${competition.category} ${competition.division}`;

/** "U15 Femenino", "Dobles U15 Masculino", "Mixtos U13", "Equipos Mayores Femenino". */
export function competitionLabel(
  competition: Pick<CategoryView, 'modality' | 'category' | 'division'>,
): string {
  if (competition.modality === 'Dobles mixtos') return `Mixtos ${competition.category}`;
  const division = competition.division === 'Mixto' ? '' : ` ${competition.division}`;
  const modality = competition.modality === 'Individual' ? '' : `${competition.modality} `;
  return `${modality}${competition.category}${division}`;
}

/** A competition by its key ("U15 · Femenino") as it reads: "U15 Femenino". */
export const keyLabel = (key: string) => key.replace('Mixtos ·', 'Mixtos').replaceAll(' · ', ' ');

const dayFormat = new Intl.DateTimeFormat('es-CO', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

/** "sáb 14 dic" (an ISO date, in its own day): short, so it fits a narrow column. */
export function dayText(iso: string): string {
  const parts = dayFormat.formatToParts(new Date(`${iso}T12:00:00`));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((entry) => entry.type === type)?.value.replaceAll('.', '') ?? '';
  return `${part('weekday')} ${part('day')} ${part('month')}`;
}

/** "sáb 14 dic · 10:30 · Mesa 2", whatever of it is known; null when nothing is. */
export function scheduleText(schedule: ScheduleView | null): string | null {
  if (!schedule) return null;
  const parts = [
    schedule.date === null ? null : dayText(schedule.date),
    schedule.time,
    schedule.table === null ? null : `Mesa ${String(schedule.table)}`,
  ].filter((part) => part !== null);
  return parts.length === 0 ? null : parts.join(' · ');
}

/** "11-8 · 9-11 · 11-5" (the sets entered, from the first side's view), or "W.O.". */
export function setsText(result: MatchResult, summary: MatchSummary): string | null {
  if (summary.walkover) return 'W.O.';
  const sets = result.sets.filter(
    (set): set is [number, number] => set[0] !== null && set[1] !== null,
  );
  return sets.length === 0 ? null : sets.map(([a, b]) => `${String(a)}-${String(b)}`).join(' · ');
}

/** A participant's name and their league's code ("ANT"), for a line of a list. */
export function sideOf(participant: Participant): { name: string; code: string | null } {
  const name = participantName(participant);
  const code = delegationCodeOf(participant);
  // A team is named after its league ("AMAGÁ"): its code would only repeat it.
  return { name, code: code !== null && searchKey(code) === searchKey(name) ? null : code };
}

/** The tournament's dates: "sáb 14 dic", or "sáb 14 dic – dom 15 dic". */
export function datesText(start: string | null, end: string | null): string | null {
  if (start === null) return null;
  if (end === null || end === start) return dayText(start);
  return `${dayText(start)} – ${dayText(end)}`;
}

/** "Ánimo  Cali" → "animo cali": a text to search in (no accents, case nor extra spaces). */
export const searchKey = (text: string) =>
  text
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replaceAll(/\s+/g, ' ')
    .trim();

/** A scoreboard's reference without the encounter's game ("…|g|0|3|2" → "…|g|0|3"). */
export const matchKeyOf = (reference: string) => reference.split('|').slice(0, 4).join('|');
