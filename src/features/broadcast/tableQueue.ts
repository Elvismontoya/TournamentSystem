// The queue of a streamed table: the tournament's matches the program (or the match itself)
// puts on that table, in order of day and time, that still have to be played. Team encounters
// go match by match, with the encounter (for its global score) and the two teams.
import type { LiveMatchInput } from '../../api/broadcast.ts';
import {
  isTeam,
  playersOf,
  type CategoryView,
  type EncounterView,
  type MatchSchedule,
  type MatchSummary,
  type Participant,
  type Player,
  type TournamentData,
} from '../../api/types.ts';

export interface QueueItem {
  /** The match's reference on the scoreboard (unique in the tournament). */
  key: string;
  date: string | null;
  time: string | null;
  /** What gets loaded on the table. */
  input: LiveMatchInput;
  /** Equipos: which match of the encounter ("Partido 2 · B – Y"). */
  detail: string | null;
  /** Equipos: the lineup isn't in yet (the sheet's letters stand for the players). */
  lineupPending: boolean;
}

/** A side's players as the scoreboard shows them: the player, or the pair's two. */
function namesOf(participant: Participant): string[] {
  return playersOf(participant).map((player) => player.name);
}

/**
 * A side's delegation on air, where a flag would go: its code ("ANT"), or its name without one;
 * both of a pair of two leagues ("ANT / BOG"); a team's.
 */
function delegationOf(participant: Participant): string {
  const own = playersOf(participant).map((player) => player.delegationCode ?? player.delegation);
  return [...new Set(own.filter(Boolean))].join(' / ').slice(0, 40);
}

interface Found {
  schedule: MatchSchedule | null;
  summary: MatchSummary;
  sides: [Participant, Participant];
  encounter: EncounterView | null;
  key: string;
  phase: string;
  stage: 'grupos' | 'llaves';
}

/** Every match of a competition with both sides known. */
function matchesOf(competition: CategoryView): Found[] {
  const found: Found[] = [];
  competition.groupStage?.groups.forEach((group, groupIndex) => {
    group.matches.forEach((match, matchIndex) => {
      const a = group.players.at(match.players[0]);
      const b = group.players.at(match.players[1]);
      if (!a || !b) return;
      found.push({
        schedule: match.schedule,
        summary: match.summary,
        sides: [a, b],
        encounter: match.encounter,
        key: `${competition.name}|g|${String(groupIndex)}|${String(matchIndex)}`,
        phase: `Grupo ${group.name}`,
        stage: 'grupos',
      });
    });
  });
  const knockout = competition.knockout;
  if (knockout) {
    const all = [...knockout.rounds.flat(), ...(knockout.thirdPlace ? [knockout.thirdPlace] : [])];
    for (const match of all) {
      const [a, b] = match.entrants;
      if (a.kind !== 'player' || b.kind !== 'player') continue;
      const third = match === knockout.thirdPlace;
      found.push({
        schedule: match.schedule,
        summary: match.summary,
        sides: [a.player, b.player],
        encounter: match.encounter,
        key: `${competition.name}|k|${third ? 't' : String(match.round)}|${String(match.index)}`,
        phase: match.roundName,
        stage: 'llaves',
      });
    }
  }
  return found;
}

/** An encounter's matches still to play, each one its own item. */
function encounterItems(
  match: Found,
  competition: string,
  date: string | null,
  time: string | null,
  players: Map<string, Player>,
): QueueItem[] {
  const { encounter } = match;
  if (!encounter) return [];
  const teams: [string, string] = [
    isTeam(match.sides[0]) ? match.sides[0].name : namesOf(match.sides[0]).join(' / '),
    isTeam(match.sides[1]) ? match.sides[1].name : namesOf(match.sides[1]).join(' / '),
  ];
  return encounter.games
    .filter((game) => !game.skipped && !game.summary.finished)
    .map((game) => {
      const size = game.doubles ? 2 : 1;
      // Without the lineup, the sheet's letters ("A", "C / A o B") stand for the players.
      const side = (index: 0 | 1): string[] => {
        const ids = game.players[index];
        if (ids) return ids.map((id) => players.get(id)?.name ?? '?');
        const letters = game.labels[index].split(' / ');
        return Array.from({ length: size }, (_, at) => letters.at(at) ?? letters.at(0) ?? '?');
      };
      return {
        key: `${match.key}|${String(game.index)}`,
        date,
        time,
        input: {
          reference: `${match.key}|${String(game.index)}`,
          competition,
          phase: match.phase,
          players: [side(0), side(1)],
          delegations: [delegationOf(match.sides[0]), delegationOf(match.sides[1])],
          encounter: match.key,
          teams,
          bestOf: null,
          stage: match.stage,
        },
        detail: `Partido ${String(game.index + 1)} · ${game.labels[0]} – ${game.labels[1]}`,
        lineupPending: game.players[0] === null || game.players[1] === null,
      };
    });
}

const later = (value: string | null) => value ?? '￿';

/**
 * The matches of the tournament on `table` that still have to be played (not finished in the
 * tournament's results, not loaded on the scoreboard yet), by day and time.
 */
export function tableQueue(data: TournamentData, table: number, loaded: string[]): QueueItem[] {
  const done = new Set(loaded);
  const players = new Map(data.players.map((player) => [player.id, player]));
  const items: QueueItem[] = [];
  for (const competition of data.categories) {
    for (const match of matchesOf(competition)) {
      if (match.schedule?.table !== table || match.summary.finished) continue;
      const { date, time } = match.schedule;
      if (match.encounter) {
        items.push(...encounterItems(match, competition.name, date, time, players));
        continue;
      }
      if (isTeam(match.sides[0]) || isTeam(match.sides[1])) continue;
      items.push({
        key: match.key,
        date,
        time,
        input: {
          reference: match.key,
          competition: competition.name,
          phase: match.phase,
          players: [namesOf(match.sides[0]), namesOf(match.sides[1])],
          delegations: [delegationOf(match.sides[0]), delegationOf(match.sides[1])],
          encounter: null,
          teams: null,
          bestOf: null,
          stage: match.stage,
        },
        detail: null,
        lineupPending: false,
      });
    }
  }
  return items
    .filter((item) => !done.has(item.key))
    .map((item, order) => ({ item, order }))
    .sort(
      (a, b) =>
        later(a.item.date).localeCompare(later(b.item.date)) ||
        later(a.item.time).localeCompare(later(b.item.time)) ||
        a.order - b.order,
    )
    .map(({ item }) => item);
}
