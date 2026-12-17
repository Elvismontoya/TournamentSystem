// Print pages: where they live and how knockout matches are numbered on paper.

import { participantBib, participantName } from '../../api/types.ts';
import type {
  Entrant,
  GroupView,
  KnockoutMatchView,
  KnockoutView,
  MatchView,
} from '../../api/types.ts';

/** URL of a print page of a tournament's competition. */
export function printUrl(slug: string, competition: string, path: string): string {
  // The path may bring its own query (partidos?lista=…).
  const separator = path.includes('?') ? '&' : '?';
  return `/torneos/${encodeURIComponent(slug)}/imprimir/${path}${separator}competencia=${encodeURIComponent(competition)}`;
}

/**
 * Match IDs typed by hand, without repeats and in the order typed: "5, 6", "1-10" or mixed
 * ("1-5, 8 12"). A reversed range ("10-1") counts as 1-10.
 */
export function parseMatchIds(value: string): number[] {
  const ids = value
    .split(/[\s,;]+/)
    .filter(Boolean)
    .flatMap((part) => {
      const range = /^(\d+)-(\d+)$/.exec(part);
      if (!range) return [Number(part)];
      const from = Math.min(Number(range[1]), Number(range[2]));
      const to = Math.max(Number(range[1]), Number(range[2]));
      // Capped so a typo ("1-99999") doesn't freeze the page.
      return Array.from({ length: Math.min(to - from + 1, 500) }, (_, index) => from + index);
    });
  return [...new Set(ids)];
}

/** Print page of several match scoresheets (two per sheet), by key ("k1-3", "g0-5"). */
export function matchSheetsPath(keys: string[]): string {
  return `partidos?lista=${keys.join(',')}`;
}

const FRAME_ID = 'print-frame';

/**
 * The page's title before printing: a print page may change the tab's (the PDF's file name)
 * while printing, and each page has its own (layouts/usePageTitle.ts). Null when none is lent.
 */
let pageTitle: string | null = null;

/** The page gets its own title back. */
function restoreTitle(): void {
  if (pageTitle !== null) document.title = pageTitle;
  pageTitle = null;
}

/**
 * Prints a print page without leaving the current one (no new tab): it loads in a hidden
 * frame, which opens the browser's print dialog by itself once its data is in (see
 * PrintLayout). The frame is removed after printing (or replaced by the next one), and the
 * tab gets its own title back.
 */
export function printInPage(url: string): void {
  document.getElementById(FRAME_ID)?.remove();
  restoreTitle();
  pageTitle = document.title;
  const frame = document.createElement('iframe');
  frame.id = FRAME_ID;
  frame.title = 'Impresión';
  frame.setAttribute('aria-hidden', 'true');
  // Off-screen but with a page width, so the sheet lays out as on paper.
  Object.assign(frame.style, {
    position: 'fixed',
    left: '-10000px',
    top: '0',
    width: '1024px',
    height: '800px',
    border: '0',
  });
  frame.addEventListener('load', () => {
    frame.contentWindow?.addEventListener('afterprint', () => {
      restoreTitle();
      // Removed a moment later: some browsers still use it right after the dialog closes.
      setTimeout(() => {
        frame.remove();
      }, 1000);
    });
  });
  frame.src = url;
  document.body.append(frame);
}

/**
 * Match ID of a knockout match: IDs are unique in the competition, the group matches first,
 * so the bracket goes on after them. Inside the bracket, the whole first round first, then
 * the next round… as in the federation's spreadsheets; the match for 3rd place goes last.
 */
export function matchNumber(knockout: KnockoutView, round: number, index: number): number {
  const offset = knockout.groupMatches;
  const before = knockout.rounds.slice(0, round).reduce((sum, matches) => sum + matches.length, 0);
  if (round === knockout.rounds.length - 1 && index === 1) {
    return offset + knockout.rounds.reduce((sum, matches) => sum + matches.length, 0) + 1;
  }
  return offset + before + index + 1;
}

/**
 * Match ID of a group match: round by round, as they are played (the 1st match of every
 * group, G1, G2…, then the 2nd of every group…). The bracket's IDs go on after them.
 */
export function groupMatchNumber(
  groups: Pick<GroupView, 'matches'>[],
  groupIndex: number,
  matchIndex: number,
): number {
  // Every group's matches of the earlier rounds, then this round's of the earlier groups.
  const earlierRounds = groups.reduce(
    (sum, group) => sum + Math.min(group.matches.length, matchIndex),
    0,
  );
  const earlierGroups = groups
    .slice(0, groupIndex)
    .filter((group) => group.matches.length > matchIndex).length;
  return earlierRounds + earlierGroups + 1;
}

const ROUND_ORDINALS = [
  '1ra',
  '2da',
  '3ra',
  '4ta',
  '5ta',
  '6ta',
  '7ma',
  '8va',
  '9na',
  '10ma',
  '11va',
  '12va',
  '13va',
  '14va',
  '15va',
];

/** "6ta ronda" for a group's 6th match (matchIndex 5): each group plays one per round. */
export function groupRoundText(matchIndex: number): string {
  return `${ROUND_ORDINALS.at(matchIndex) ?? `${String(matchIndex + 1)}.ª`} ronda`;
}

/**
 * Match ID to suggest when printing by ID: the next match still to play (in ID order: not
 * finished nor a W.O.), preferring one whose two players are already known; with every match
 * played, the first one. Empty when there are no matches.
 */
export function nextPendingId(
  matches: {
    id: number;
    match: { summary: { finished: boolean; walkover: boolean }; playable?: boolean };
  }[],
): string {
  const pending = matches.filter(({ match }) => !match.summary.finished && !match.summary.walkover);
  const next =
    pending.find(({ match }) => match.playable !== false) ?? pending.at(0) ?? matches.at(0);
  return next ? String(next.id) : '';
}

/** A group match with its match ID, as listed for printing by number. */
export interface NumberedGroupMatch {
  id: number;
  groupIndex: number;
  match: MatchView;
  group: GroupView;
}

/** Every group match with its match ID, in ID order. */
export function numberedGroupMatches(groups: GroupView[]): NumberedGroupMatch[] {
  return groups
    .flatMap((group, groupIndex) =>
      group.matches.map((match) => ({
        id: groupMatchNumber(groups, groupIndex, match.index),
        groupIndex,
        match,
        group,
      })),
    )
    .sort((a, b) => a.id - b.id);
}

/**
 * Where one side of a match comes from while it isn't known: "1.º G3" in the first round,
 * "Ganador P5" later, "Perdedor P29" in the match for 3rd place.
 */
export function entrantSource(
  knockout: KnockoutView,
  round: number,
  index: number,
  side: 0 | 1,
): string {
  const last = knockout.rounds.length - 1;
  if (round === last && index === 1) {
    return `Perdedor P${String(matchNumber(knockout, last - 1, side))}`;
  }
  if (round === 0) {
    const slot = knockout.slots.at(index * 2 + side);
    if (!slot || slot.kind === 'bye') return 'Bye';
    // A pair placed directly (doubles) is always known: this is only a fallback.
    if (slot.kind === 'entry') return `Posición ${String(index * 2 + side + 1)}`;
    return `${String(slot.place)}.º G${String(slot.groupIndex + 1)}`;
  }
  return `Ganador P${String(matchNumber(knockout, round - 1, index * 2 + side))}`;
}

/** A knockout match with its match ID, as listed for printing by number. */
export interface NumberedMatch {
  id: number;
  match: KnockoutMatchView;
  /** "Cuartos de final · 2" or "Tercer puesto". */
  label: string;
  /** Print page inside /imprimir. */
  path: string;
}

/** Every knockout match that is played (no byes), with its match ID, in ID order. */
export function numberedMatches(knockout: KnockoutView): NumberedMatch[] {
  const third = knockout.thirdPlace;
  const all = [...knockout.rounds.flat(), ...(third ? [third] : [])];
  return all
    .filter((match) => match.entrants.every((entrant) => entrant.kind !== 'bye'))
    .map((match) => ({
      id: matchNumber(knockout, match.round, match.index),
      match,
      label: match === third ? match.roundName : `${match.roundName} · ${String(match.index + 1)}`,
      path: `partido/${String(match.round)}/${String(match.index)}`,
    }))
    .sort((a, b) => a.id - b.id);
}

/**
 * "12 · Juan Pérez" for a known player ("12 / 15 · Juan Pérez / Luis Gil" for a pair); for
 * the others, where they come from.
 */
export function entrantText(entrant: Entrant, from: string): string {
  if (entrant.kind === 'player') {
    // A team has no Nr. (only its code, if any).
    const bib = participantBib(entrant.player);
    return bib === ''
      ? participantName(entrant.player)
      : `${bib} · ${participantName(entrant.player)}`;
  }
  if (entrant.kind === 'bye') return 'Bye';
  return from;
}
