import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { ApiError } from '../../api/client.ts';
import { isTeam, type KnockoutView, type Settings } from '../../api/types.ts';
import { useToast } from '../../components/toast/toastContext.ts';
import { EncounterCard, type EncounterActions } from '../matches/EncounterCard.tsx';
import { MatchScheduleControl } from '../matches/MatchScheduleControl.tsx';
import { ScoreCard } from '../matches/ScoreCard.tsx';
import { STATE_FILTERS, stateOf, type StateFilter } from '../matches/matchState.ts';
import { EncounterPrintLinks, PrintLink } from '../print/PrintLink.tsx';
import { matchNumber } from '../print/printing.ts';
import { knockoutWalkoverText, teamWalkoverText } from '../tournament/settingsText.ts';
import type { Tournament } from '../tournament/useTournament.ts';
import { knockoutSearch } from './knockoutMatchSearch.ts';

// Knockout matches to load, round by round (in Llaves; and in Partidos for doubles, where the
// bracket is all there is).

const LOCKED_MATCH =
  'Ya hay resultados en el partido siguiente (o en el del 3.er puesto): bórralos primero para cambiar este.';

/** Why no knockout match is listed: the search, the state filter, or none playable yet. */
function emptyText({
  searching,
  matchId,
  query,
  state,
}: {
  searching: boolean;
  matchId: number | null;
  query: string;
  state: StateFilter;
}): string {
  const inState = state === 'todos' ? '' : ' en ese estado';
  if (searching && matchId !== null) {
    return `No hay ningún partido de llaves con el número #${String(matchId)}${inState}.`;
  }
  if (searching) return `Ningún partido de llaves coincide con «${query}»${inState}.`;
  if (state === 'todos') {
    return 'Los partidos aparecen aquí cuando sus dos lados están definidos (en individual, al terminar los grupos).';
  }
  const label = STATE_FILTERS.find(([value]) => value === state)?.[1] ?? '';
  return `No hay partidos de llaves ${label.toLowerCase()}.`;
}

/** Knockout matches to play, round by round, with the same scoresheet as the group stage. */
export function KnockoutMatches({
  knockout,
  settings,
  competition,
  onSet,
  onScore,
  onWalkover,
  onSchedule,
  onCards,
  actions,
  readOnly,
  query,
  state,
}: {
  /** Equipos: what an encounter's card does (lineups and its matches). */
  actions: EncounterActions;
  /** The search (in the bar above the bracket): a match number, a player's Nr. or name. */
  query: string;
  /** Only the matches in this state (the filter next to the search). */
  state: StateFilter;
  knockout: KnockoutView;
  settings: Settings;
  /** Competition key, for the print links. */
  competition: string;
  onSet: Tournament['updateKnockoutSet'];
  onScore: Tournament['updateKnockoutScore'];
  onWalkover: Tournament['setKnockoutWalkover'];
  onSchedule: Tournament['setSchedule'];
  onCards: Tournament['setCards'];
  /** Not the organizer: the scores are shown, not editable. */
  readOnly: boolean;
}) {
  const toast = useToast();
  const { thirdPlace } = knockout;
  // Equipos: every match is an encounter.
  const teams = knockout.rounds.some((round) => round.some((match) => match.encounter !== null));
  const { searching, matchId, searchedId, searchedBib, found } = knockoutSearch(knockout, query);
  const filtering = searching || state !== 'todos';
  // The match for 3rd place goes right before the final (it is usually played first).
  const sections = [...knockout.rounds];
  if (thirdPlace) sections.splice(-1, 0, [thirdPlace]);
  const rounds = sections
    .map((matches) => {
      const playable = matches.filter(
        (match) =>
          match.playable && found(match) && (state === 'todos' || stateOf(match) === state),
      );
      const waiting = matches.filter(
        (match) => match.entrants.every((entrant) => entrant.kind !== 'bye') && !match.playable,
      ).length;
      return {
        name: matches[0]?.roundName ?? '',
        playable,
        waiting,
        // Every match of the round played: it starts minimized.
        complete:
          waiting === 0 && playable.length > 0 && playable.every((match) => match.summary.finished),
      };
    })
    // While searching or filtering by state, only the rounds with matches found.
    .filter((round) => round.playable.length > 0 || (!filtering && round.waiting > 0));
  // Rounds opened or closed by hand; the others follow whether they are complete.
  const [opened, setOpened] = useState<Partial<Record<string, boolean>>>({});

  return (
    <section aria-labelledby="knockout-matches" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h3 id="knockout-matches" className="text-lg font-semibold">
          Partidos de llaves
        </h3>
        <span className="text-sm text-neutral-400 tabular-nums">
          {knockout.played} de {knockout.playable} jugados
        </span>
      </div>

      {rounds.length === 0 && (
        <p className="rounded-3xl border border-dashed border-white/15 px-5 py-8 text-center text-sm text-neutral-400">
          {emptyText({ searching, matchId, query, state })}
        </p>
      )}

      {rounds.map((round) => {
        // A search or a state filter always shows what it found.
        const open = opened[round.name] ?? (!round.complete || filtering);
        return (
          <div key={round.name} className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <h4 className="flex items-center gap-2 font-display font-semibold text-neutral-200">
                {round.name}
                {round.complete && (
                  <span className="rounded-md bg-secondary-500/15 px-2 py-0.5 text-xs font-medium text-secondary-300">
                    Terminada
                  </span>
                )}
              </h4>
              {round.waiting > 0 && (
                <span className="text-xs text-neutral-500">
                  {round.waiting}{' '}
                  {teams
                    ? `${round.waiting === 1 ? 'encuentro espera' : 'encuentros esperan'} a sus equipos`
                    : `${round.waiting === 1 ? 'partido espera' : 'partidos esperan'} a sus jugadores`}
                </span>
              )}
              {round.playable.length > 0 && (
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => {
                    setOpened((current) => ({ ...current, [round.name]: !open }));
                  }}
                  className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-neutral-400 hover:bg-neutral-800 hover:text-white"
                >
                  <ChevronDown
                    className={`size-3.5 transition-transform ${open ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                  {open
                    ? 'Ocultar'
                    : `Ver ${String(round.playable.length)} ${round.playable.length === 1 ? 'partido' : 'partidos'}`}
                </button>
              )}
            </div>
            {open && round.playable.length > 0 && (
              <ol className="grid animate-unfold grid-cols-1 gap-4 xl:grid-cols-2">
                {round.playable.map((match) => {
                  const [a, b] = match.entrants;
                  if (a.kind !== 'player' || b.kind !== 'player') return null;
                  const label =
                    match === thirdPlace
                      ? match.roundName
                      : `${match.roundName} · ${String(match.index + 1)}`;
                  const id = matchNumber(knockout, match.round, match.index);
                  const target = {
                    phase: 'knockout' as const,
                    round: match.round,
                    matchIndex: match.index,
                  };
                  const header = (
                    <>
                      <span
                        title={`ID del partido: ${String(id)}`}
                        className={`rounded-md px-2 py-0.5 font-display text-sm font-bold tabular-nums ${
                          id === searchedId
                            ? 'bg-yellow-300 text-neutral-950 ring-2 ring-yellow-300/40'
                            : 'bg-neutral-800 text-white'
                        }`}
                      >
                        #{id}
                      </span>
                      <span className="rounded-md bg-primary-500/15 px-2 py-0.5 font-display text-sm font-bold text-primary-300">
                        {label}
                      </span>
                      <MatchScheduleControl
                        schedule={match.schedule}
                        ownSchedule={match.ownSchedule}
                        label={`Partido #${String(id)} · ${label}`}
                        defaultDate={settings.startDate}
                        tables={settings.tables}
                        readOnly={readOnly}
                        onSave={(schedule) =>
                          onSchedule(
                            { phase: 'knockout', round: match.round, matchIndex: match.index },
                            schedule,
                          )
                        }
                      />
                      {match.encounter && isTeam(a.player) && isTeam(b.player) ? (
                        <EncounterPrintLinks
                          competition={competition}
                          path={`partido/${String(match.round)}/${String(match.index)}`}
                          name={`#${String(id)}`}
                          tossed={match.encounter.lineup.abc !== null}
                        />
                      ) : (
                        <PrintLink
                          compact
                          competition={competition}
                          path={`partido/${String(match.round)}/${String(match.index)}`}
                          label={`Imprimir planilla del partido #${String(id)}`}
                        />
                      )}
                    </>
                  );
                  const caption =
                    match === thirdPlace
                      ? 'Partido por el 3.er puesto'
                      : `${match.roundName}, partido ${String(match.index + 1)}`;
                  // Equipos: an encounter of five matches, with its lineups.
                  if (match.encounter && isTeam(a.player) && isTeam(b.player)) {
                    return (
                      <EncounterCard
                        key={`${String(match.round)}-${String(match.index)}`}
                        header={header}
                        caption={caption}
                        teams={[a.player, b.player]}
                        match={{
                          result: match.result,
                          summary: match.summary,
                          encounter: match.encounter,
                        }}
                        target={target}
                        scoring={settings.scoring}
                        walkoverText={teamWalkoverText(settings, true)}
                        lockedReason={match.locked ? LOCKED_MATCH : undefined}
                        readOnly={readOnly}
                        highlightBib={searchedBib}
                        actions={actions}
                        onTeamWalkover={(absent) => {
                          onWalkover(match.round, match.index, absent);
                        }}
                      />
                    );
                  }
                  return (
                    <ScoreCard
                      key={`${String(match.round)}-${String(match.index)}`}
                      highlightBib={searchedBib}
                      header={header}
                      caption={
                        match === thirdPlace
                          ? 'Partido por el 3.er puesto'
                          : `${match.roundName}, partido ${String(match.index + 1)}`
                      }
                      sides={[{ player: a.player }, { player: b.player }]}
                      match={match}
                      walkoverText={knockoutWalkoverText(settings)}
                      lockedReason={match.locked ? LOCKED_MATCH : undefined}
                      readOnly={readOnly}
                      scoring={settings.scoring}
                      onSet={(setIndex, side, value) => {
                        onSet(match.round, match.index, setIndex, side, value);
                      }}
                      onScore={(side, value) => {
                        onScore(match.round, match.index, side, value);
                      }}
                      onWalkover={(absent) => {
                        onWalkover(match.round, match.index, absent);
                      }}
                      cards={match.cards}
                      onCards={(side, cards) => {
                        onCards(
                          { phase: 'knockout', round: match.round, matchIndex: match.index },
                          side,
                          cards,
                        ).catch((error: unknown) => {
                          toast.error(
                            'No se pudieron guardar las tarjetas',
                            error instanceof ApiError ? error.message : undefined,
                          );
                        });
                      }}
                    />
                  );
                })}
              </ol>
            )}
          </div>
        );
      })}
    </section>
  );
}
