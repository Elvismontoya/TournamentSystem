import { Fragment } from 'react';
import { useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { isTeamCompetition, type EncounterView, type TournamentView } from '../../api/types.ts';
import { MatchScoreCard, type MatchScoreCardProps } from '../../features/print/MatchScoreCard.tsx';
import { TeamEncounterSheet, TeamLineupSheet } from '../../features/print/TeamSheets.tsx';
import {
  entrantSource,
  groupMatchNumber,
  groupRoundText,
  matchNumber,
} from '../../features/print/printing.ts';
import { competitionTitle } from '../../features/print/report.ts';
import { dateRangeText } from '../../features/tournament/settingsText.ts';
import type { Tournament } from '../../features/tournament/useTournament.ts';
import { Sheet } from './PrintLayout.tsx';

// Individual match scoresheets (knockout or group matches), two per A4 page: one match
// (partido/…, grupo/…/partido/…) or a list of them (partidos?lista=k1-3,g0-5…).
// Equipos: one A4 page per encounter, its «Planilla encuentro equipos», or with
// ?planilla=inscripcion its «Planilla inscripción equipos» (each captain's lineup).

type CardData = Omit<MatchScoreCardProps, 'tournament'> & {
  /** Equipos: the encounter (null in the other modalities). */
  encounter: EncounterView | null;
};

/** The sheet of a knockout match (round, index), or null if it doesn't exist. */
function knockoutCard(view: TournamentView, round: number, index: number): CardData | null {
  const { knockout, settings } = view;
  if (!knockout) return null;
  const isThird = round === knockout.rounds.length - 1 && index === 1;
  const match = isThird ? knockout.thirdPlace : knockout.rounds.at(round)?.at(index);
  if (!match) return null;
  const side = (at: 0 | 1) => {
    const entrant = match.entrants[at];
    return {
      player: entrant.kind === 'player' ? entrant.player : null,
      from: entrantSource(knockout, round, index, at),
    };
  };
  return {
    matchId: String(matchNumber(knockout, round, index)),
    event: competitionTitle(view.competition),
    stage: isThird ? 'Tercer puesto' : `${match.roundName} · ${String(index + 1)}`,
    sides: [side(0), side(1)],
    bestOf: settings.knockoutSetsPerMatch,
    schedule: match.schedule,
    encounter: match.encounter,
  };
}

/** The sheet of a group match (group, match), or null if it doesn't exist. */
function groupCard(view: TournamentView, groupIndex: number, matchIndex: number): CardData | null {
  const group = view.groupStage?.groups.at(groupIndex);
  const match = group?.matches.find((candidate) => candidate.index === matchIndex);
  if (!group || !match) return null;
  const [first, second] = match.players;
  const side = (position: number) => ({
    player: group.players.at(position) ?? null,
    from: `${String(position + 1)} del Grupo ${group.name}`,
    position: position + 1,
  });
  return {
    matchId: String(groupMatchNumber(view.groupStage?.groups ?? [], groupIndex, matchIndex)),
    event: competitionTitle(view.competition),
    stage: `Grupo ${group.name} - ${groupRoundText(matchIndex)} (${String(first + 1)}-${String(second + 1)})`,
    sides: [side(first), side(second)],
    bestOf: view.settings.setsPerMatch,
    schedule: match.schedule,
    encounter: match.encounter,
  };
}

/** "k1-3" (knockout round 1, match 3) or "g0-5" (group 0, match 5) → its sheet. */
function cardOf(view: TournamentView, key: string): CardData | null {
  const found = /^([kg])(\d+)-(\d+)$/.exec(key.trim());
  if (!found) return null;
  const [, kind, a, b] = found;
  return kind === 'k'
    ? knockoutCard(view, Number(a), Number(b))
    : groupCard(view, Number(a), Number(b));
}

/**
 * The sheets, two per page with a cutting line between them; in Equipos, one encounter's per
 * page (its lineup sheet with ?planilla=inscripcion).
 */
function Cards({ view, cards }: { view: TournamentView; cards: CardData[] }) {
  const [search] = useSearchParams();
  if (cards.length === 0) {
    return <p className="py-24 text-center">Ese partido no existe.</p>;
  }
  const tournament = {
    name: view.name,
    dates: dateRangeText(view.settings),
    location: view.settings.location,
  };
  if (isTeamCompetition(view.competition)) {
    const TeamSheet =
      search.get('planilla') === 'inscripcion' ? TeamLineupSheet : TeamEncounterSheet;
    return (
      <>
        {cards.flatMap(({ encounter, ...card }) =>
          encounter
            ? [
                <Sheet key={card.matchId}>
                  <TeamSheet tournament={tournament} encounter={encounter} {...card} />
                </Sheet>,
              ]
            : [],
        )}
      </>
    );
  }
  const pages = Array.from({ length: Math.ceil(cards.length / 2) }, (_, page) =>
    cards.slice(page * 2, page * 2 + 2),
  );
  return (
    <>
      {pages.map((pair, page) => (
        <Sheet key={page}>
          {pair.map((card, index) => (
            <Fragment key={card.matchId}>
              {index === 1 && (
                <div className="my-[4mm] border-t border-dashed border-neutral-400" />
              )}
              <MatchScoreCard
                tournament={tournament}
                matchId={card.matchId}
                event={card.event}
                stage={card.stage}
                sides={card.sides}
                bestOf={card.bestOf}
                schedule={card.schedule}
              />
            </Fragment>
          ))}
        </Sheet>
      ))}
    </>
  );
}

/** One knockout match: partido/:round/:matchIndex. */
export function MatchSheetPage() {
  const { view } = useOutletContext<Tournament>();
  const { round = '0', matchIndex = '0' } = useParams();
  const card = knockoutCard(view, Number(round), Number(matchIndex));
  return <Cards view={view} cards={card ? [card] : []} />;
}

/** One group match: grupo/:groupIndex/partido/:matchIndex. */
export function GroupMatchSheetPage() {
  const { view } = useOutletContext<Tournament>();
  const { groupIndex = '0', matchIndex = '0' } = useParams();
  const card = groupCard(view, Number(groupIndex), Number(matchIndex));
  return <Cards view={view} cards={card ? [card] : []} />;
}

/** Several matches, two per page: partidos?lista=k1-3,g0-5… */
export function MatchSheetsPage() {
  const { view } = useOutletContext<Tournament>();
  const [search] = useSearchParams();
  const cards = (search.get('lista') ?? '')
    .split(',')
    .map((key) => cardOf(view, key))
    .filter((card): card is CardData => card !== null);
  return <Cards view={view} cards={cards} />;
}
