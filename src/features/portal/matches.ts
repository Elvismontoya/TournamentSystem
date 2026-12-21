// Every match of a tournament as the public page lists them (Programación, a player's page, a
// match's own page): its competition and phase, its two sides, its result and when and where
// it is played.
import {
  playersOf,
  type CategoryView,
  type EncounterView,
  type Entrant,
  type MatchCard,
  type MatchCards,
  type MatchResult,
  type MatchSummary,
  type Participant,
  type ScheduleView,
} from '../../api/types.ts';

/** A side of a match: who plays it, or why nobody does yet. */
export type MatchSide = { participant: Participant } | { note: string };

export interface PortalMatch {
  /** As the scoreboards name it ("U15 · Femenino|g|0|3"): tells if it is on a table now. */
  key: string;
  competition: CategoryView;
  /** "Grupo 2", "Cuartos de final", "3.er puesto". */
  phase: string;
  sides: [MatchSide, MatchSide];
  result: MatchResult;
  summary: MatchSummary;
  /** Cards and time-out of each side (A, AR1, AR2, TO), in order: which, never why. */
  cards: [MatchCard[], MatchCard[]];
  schedule: ScheduleView | null;
  /** The tab that shows it. */
  stage: 'grupos' | 'llaves';
  /** Its group (index in the competition's groups), or null in the bracket. */
  groupIndex: number | null;
  /** Equipos: the encounter's lineup and matches; null otherwise. */
  encounter: EncounterView | null;
}

/** Which cards each side got (the public page doesn't show why). */
const cardsOf = (cards: MatchCards): [MatchCard[], MatchCard[]] => [
  cards[0].map(({ card }) => card),
  cards[1].map(({ card }) => card),
];

const sideOfEntrant = (entrant: Entrant): MatchSide =>
  entrant.kind === 'player'
    ? { participant: entrant.player }
    : { note: entrant.kind === 'bye' ? 'Pasa directo' : 'Por definir' };

/** The matches of a competition: its groups', then its bracket's (3rd place last). */
export function competitionMatches(competition: CategoryView): PortalMatch[] {
  const found: PortalMatch[] = [];
  competition.groupStage?.groups.forEach((group, groupIndex) => {
    group.matches.forEach((match, matchIndex) => {
      const a = group.players.at(match.players[0]);
      const b = group.players.at(match.players[1]);
      if (!a || !b) return;
      found.push({
        key: `${competition.name}|g|${String(groupIndex)}|${String(matchIndex)}`,
        competition,
        phase: `Grupo ${group.name}`,
        sides: [{ participant: a }, { participant: b }],
        result: match.result,
        summary: match.summary,
        cards: cardsOf(match.cards),
        schedule: match.schedule,
        stage: 'grupos',
        groupIndex,
        encounter: match.encounter,
      });
    });
  });
  const knockout = competition.knockout;
  if (knockout) {
    const third = knockout.thirdPlace;
    for (const match of [...knockout.rounds.flat(), ...(third ? [third] : [])]) {
      // A bye isn't played: nothing to list.
      if (match.entrants.some((entrant) => entrant.kind === 'bye')) continue;
      const isThird = match === third;
      found.push({
        key: `${competition.name}|k|${isThird ? 't' : String(match.round)}|${String(match.index)}`,
        competition,
        phase: isThird ? '3.er puesto' : match.roundName,
        sides: [sideOfEntrant(match.entrants[0]), sideOfEntrant(match.entrants[1])],
        result: match.result,
        summary: match.summary,
        cards: cardsOf(match.cards),
        schedule: match.schedule,
        stage: 'llaves',
        groupIndex: null,
        encounter: match.encounter,
      });
    }
  }
  return found;
}

/** Every match of the tournament. */
export const tournamentMatches = (competitions: CategoryView[]): PortalMatch[] =>
  competitions.flatMap(competitionMatches);

/** The match has this player on a side (alone, in a pair or in a team). */
export const playsMatch = (match: PortalMatch, playerId: string) =>
  match.sides.some(
    (side) =>
      'participant' in side && playersOf(side.participant).some((player) => player.id === playerId),
  );

/** Sorting by when: day, time, table; the ones without them last (in their order). */
export function byWhen(a: PortalMatch, b: PortalMatch): number {
  const key = (match: PortalMatch) =>
    [
      match.schedule?.date ?? '9999-99-99',
      match.schedule?.time ?? '99:99',
      String(match.schedule?.table ?? 999).padStart(3, '0'),
    ].join('|');
  return key(a).localeCompare(key(b));
}
