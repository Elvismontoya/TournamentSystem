// Tournament report ("libro de resultados"): what each section shows, computed from the API's
// data. Laid out like the federation's books: leagues, then for each category its medals,
// final positions, groups and bracket.

import type {
  BracketSlot,
  CategoryView,
  Division,
  GroupStageView,
  KnockoutMatchView,
  MatchView,
  Participant,
  PlayedModality,
  Player,
  RankingEntry,
  TournamentData,
} from '../../api/types.ts';
import { delegationCodeOf } from '../participants/delegations.ts';

/** Women first, as in the federation's books. */
const DIVISION_ORDER: Division[] = ['Femenino', 'Masculino', 'Mixto'];
const MODALITY_ORDER: PlayedModality[] = ['Individual', 'Dobles', 'Dobles mixtos', 'Equipos'];

/** A category of the report and its competitions with players (one per division). */
export interface ReportCategory {
  category: string;
  competitions: CategoryView[];
}

/** Categories in the tournament's order, each with its competitions that have players. */
export function reportCategories(data: TournamentData): ReportCategory[] {
  return data.settings.categories
    .map((category) => ({
      category,
      competitions: data.categories
        .filter((competition) => competition.category === category && competition.registered > 0)
        // Individual, then doubles, mixed doubles and teams; women first in each.
        .toSorted(
          (a, b) =>
            MODALITY_ORDER.indexOf(a.modality) - MODALITY_ORDER.indexOf(b.modality) ||
            DIVISION_ORDER.indexOf(a.division) - DIVISION_ORDER.indexOf(b.division),
        ),
    }))
    .filter((entry) => entry.competitions.length > 0);
}

/**
 * "FEMENINO SUB 13"; "SUB 13" for a mixed competition; "DOBLES FEMENINO SUB 13" and "DOBLES
 * MIXTOS SUB 13" for doubles; "EQUIPOS FEMENINO SUB 13" for teams.
 */
export function competitionTitle(
  competition: Pick<CategoryView, 'category' | 'division'> &
    Partial<Pick<CategoryView, 'modality'>>,
) {
  if (competition.modality === 'Dobles mixtos') {
    return `Dobles mixtos ${competition.category}`.toLocaleUpperCase('es');
  }
  const modality =
    competition.modality === 'Dobles' || competition.modality === 'Equipos'
      ? `${competition.modality} `
      : '';
  const division = competition.division === 'Mixto' ? '' : `${competition.division} `;
  return `${modality}${division}${competition.category}`.toLocaleUpperCase('es');
}

/** A participating delegation ("liga") and its code. */
export interface ReportLeague {
  name: string;
  code: string | null;
}

/** Every delegation with players, by name (one entry per delegation). */
export function reportLeagues(players: Player[]): ReportLeague[] {
  const byName = new Map<string, ReportLeague>();
  for (const player of players) {
    const key = player.delegation.trim().toLocaleLowerCase('es');
    if (key === '') continue;
    const known = byName.get(key);
    if (!known) byName.set(key, { name: player.delegation, code: player.delegationCode });
    else if (!known.code && player.delegationCode) known.code = player.delegationCode;
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

/**
 * How a player's league shows in the tables: its code, or the name when there's none; a pair
 * (or team) of two leagues shows both ("ANT/BOG").
 */
export const leagueOf = (player: Pick<Player, 'delegation' | 'delegationCode'> | Participant) =>
  'members' in player
    ? (delegationCodeOf(player) ?? '')
    : (player.delegationCode ?? player.delegation);

/** "1ra", "2da", "3ra" (women) or "1ro", "2do", "3ro" (men and mixed). */
export function medalLabel(position: number, division: Division): string {
  const suffix = division === 'Femenino' ? ['ra', 'da', 'ra'] : ['ro', 'do', 'ro'];
  return `${String(position)}${suffix[position - 1] ?? 'º'}`;
}

/** Medal places (1st, 2nd and the 3rd or both 3rds) of a finished competition. */
export function podium(ranking: RankingEntry[] | null): RankingEntry[] {
  return (ranking ?? []).filter((entry) => entry.position <= 3);
}

/**
 * Place of each player as the federation writes it: exact for the medals and the 4th, and a
 * range for each round ("5 a 8", "9 a 16"…). Players out in the groups share the range after
 * the bracket by their place in the group: with a bracket of 16, every 3rd is "17 a 32" and
 * every 4th "33 a 64". A single group (no bracket) keeps its exact places.
 */
export function positionLabels(
  competition: Pick<CategoryView, 'ranking' | 'knockout' | 'groupStage'>,
): Map<string, string> {
  const labels = new Map<string, string>();
  const { ranking, knockout, groupStage } = competition;
  if (!ranking) return labels;
  if (!knockout) {
    // A single group, or successive group rounds (whose knocked out share a span: «5 a 10»).
    for (const { player, position, until } of ranking) {
      labels.set(
        player.id,
        until === undefined ? String(position) : `${String(position)} a ${String(until)}`,
      );
    }
    return labels;
  }
  const size = knockout.size;
  const groupPlace = groupPlaces(groupStage);
  const qualifiers = qualifiersPerGroup(groupStage, knockout.slots);
  for (const { player, position } of ranking) {
    // Whether the player reached the bracket, not their number: with byes (10 qualifiers in a
    // bracket of 16) the players out in the groups get places 11, 12… that fit inside the size.
    const place = groupPlace.get(player.id);
    const outInGroups = groupStage !== null && (place === undefined || place > qualifiers);
    if (outInGroups) {
      const from = size * 2 ** ((place ?? qualifiers + 1) - qualifiers - 1);
      labels.set(player.id, `${String(from + 1)} a ${String(from * 2)}`);
    } else if (position <= 4) {
      labels.set(player.id, String(position));
    } else {
      labels.set(player.id, `${String(position)} a ${String(position * 2 - 2)}`);
    }
  }
  return labels;
}

/** Each player's final place in their group. */
function groupPlaces(groupStage: GroupStageView | null): Map<string, number> {
  const places = new Map<string, number>();
  for (const group of groupStage?.groups ?? []) {
    for (const row of group.table.rows) places.set(row.player.id, row.position);
  }
  return places;
}

/** Players per group in the bracket (1 or 2), as drawn. */
function qualifiersPerGroup(groupStage: GroupStageView | null, slots: BracketSlot[]): number {
  if (!groupStage) return 2;
  return slots.some((slot) => slot.kind === 'qualifier' && slot.place === 2) ? 2 : 1;
}

/** The match of a group between two players (by their place in the group), or undefined. */
export function groupMatch(
  matches: MatchView[],
  a: number,
  b: number,
): { match: MatchView; side: 0 | 1 } | undefined {
  for (const match of matches) {
    const [first, second] = match.players;
    if (first === a && second === b) return { match, side: 0 };
    if (first === b && second === a) return { match, side: 1 };
  }
  return undefined;
}

/** "3 - 1", "3 - wo" or "wo - 3" from one side; empty while not played. */
export function scoreText(match: Pick<MatchView, 'summary'>, side: 0 | 1): string {
  const { summary } = match;
  if (!summary.started) return '';
  const own = summary.sets[side];
  const rival = summary.sets[side === 0 ? 1 : 0];
  if (summary.walkover) {
    return summary.winner === side ? `${String(own)} - wo` : `wo - ${String(rival)}`;
  }
  return `${String(own)} - ${String(rival)}`;
}

/** Result of a finished knockout match from its winner's side: "3 - 1 (-7, 8, 8, 6)". */
export function knockoutResultText(match: KnockoutMatchView): string | null {
  const { summary } = match;
  if (!summary.finished || summary.winner === null) return null;
  const score = scoreText(match, summary.winner);
  const sets = match.notation[summary.winner];
  return sets && !summary.walkover ? `${score} (${sets})` : score;
}
