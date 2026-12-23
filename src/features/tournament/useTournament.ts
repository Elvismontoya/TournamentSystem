import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../../api/client.ts';
import { useAuth } from '../auth/authContext.ts';
import { canOrganize } from '../../api/auth.ts';
import { tournamentsApi } from '../../api/tournaments.ts';
import {
  categoriesOf,
  isDirectKnockout,
  isTeamCompetition,
  participantRanking,
  teamSize,
} from '../../api/types.ts';
import type {
  PairModality,
  PlayedModality,
  BracketSlot,
  CategoryView,
  Division,
  DrawPreview,
  GameResult,
  KnockoutMatchView,
  MatchResult,
  MatchView,
  GivenCard,
  MatchSchedule,
  ScheduleTarget,
  NewPlayer,
  Player,
  PlayerUpdate,
  Program,
  SettingsUpdate,
  SheetFile,
  SheetImport,
  TournamentData,
  TournamentView,
} from '../../api/types.ts';

/**
 * Tournament shared by every section (Outlet context): the view of the category chosen in
 * the header, plus the actions. Groups, matches and bracket actions apply to that category.
 */
export interface Tournament {
  view: TournamentView;
  /** Everything the API returned: every competition (e.g. for the tournament report). */
  data: TournamentData;
  /**
   * The logged-in organizer owns it, with an active subscription (or is the superuser): only
   * then the sections show their editing tools (anyone else sees the tournament read-only; the
   * API refuses their changes anyway).
   */
  canEdit: boolean;
  /**
   * The logged-in account owns it but its subscription isn't active: it sees its tournament
   * (and its public page stays), but can't change it until it subscribes again.
   */
  readOnly: boolean;
  /**
   * Competitions (a category in a division) with registered players, each with how many: each
   * one plays apart. While nobody is registered, all of them.
   */
  competitions: {
    name: string;
    modality: PlayedModality;
    category: string;
    division: Division;
    registered: number;
  }[];
  /** Shows another competition in every section. */
  selectCategory: (competition: string) => void;
  /** Message of the last action that failed (shown in a banner), or null. */
  actionError: string | null;
  dismissActionError: () => void;
  /** Throws ApiError (e.g. rules locked by results) so the form can show it. */
  updateSettings: (settings: SettingsUpdate) => Promise<void>;
  /** Deletes the tournament for good. Throws ApiError. */
  deleteTournament: () => Promise<void>;
  /** Throws ApiError (e.g. Nr. already taken) so the form can show it. */
  addPlayer: (entry: NewPlayer) => Promise<Player>;
  /** Throws ApiError (e.g. Nr. already taken) so the form can show it. */
  updatePlayer: (playerId: string, entry: PlayerUpdate) => Promise<void>;
  /** Throws ApiError (e.g. the player is in a group). */
  removePlayer: (playerId: string) => Promise<void>;
  /** Removes every player (every category) and the draws. Throws ApiError. */
  removeAllPlayers: () => Promise<void>;
  /**
   * A pair made by hand, in the category chosen (default: the older of its players' own ones).
   * Throws ApiError (genders, already in a pair, a younger category…) for the form.
   */
  addPair: (
    modality: PairModality,
    playerIds: [string, string],
    category?: string,
  ) => Promise<void>;
  /** Changes a pair's players and/or its category (kept when not sent). Throws ApiError. */
  updatePair: (pairId: string, playerIds: [string, string], category?: string) => Promise<void>;
  /** Separates a pair. Throws ApiError (it is in a drawn bracket). */
  removePair: (pairId: string) => Promise<void>;
  /**
   * A team made by hand, in the category chosen (default: the oldest of its players' own ones).
   * Throws ApiError (genders, already in a team, too few players…) for the form.
   */
  addTeam: (playerIds: string[], category?: string) => Promise<void>;
  /** Changes a team's players and/or its category (kept when not sent). Throws ApiError. */
  updateTeam: (teamId: string, playerIds: string[], category?: string) => Promise<void>;
  /** Dissolves a team. Throws ApiError (it is in its groups). */
  removeTeam: (teamId: string) => Promise<void>;
  /** What importing the leagues' registration files would do (nothing is saved). */
  previewSheets: (files: SheetFile[]) => Promise<SheetImport>;
  /** Imports them. Throws ApiError (with one detail per problem). */
  importSheets: (files: SheetFile[]) => Promise<SheetImport>;
  previewDraw: (groupSize: number) => Promise<DrawPreview>;
  drawGroups: (groupSize: number) => Promise<void>;
  /** Deletes the group draw (only without group results). Throws ApiError. */
  deleteGroupDraw: () => Promise<void>;
  setGroupPlayers: (groupIndex: number, playerIds: string[]) => Promise<void>;
  /** Adds a group by hand, at the end. Throws ApiError. */
  addGroup: (playerIds: string[]) => Promise<void>;
  /** Order drawn for a tie nothing breaks (empty: remove it). Throws ApiError. */
  setTieOrder: (groupIndex: number, playerIds: string[]) => Promise<void>;
  /** «Grupos sucesivos»: draws the next round (or the final group). Throws ApiError. */
  drawNextGroupRound: () => Promise<void>;
  /** «Grupos sucesivos»: deletes the last round (only without results). Throws ApiError. */
  deleteLastGroupRound: () => Promise<void>;
  updateSet: (
    groupIndex: number,
    matchIndex: number,
    setIndex: number,
    side: 0 | 1,
    value: number | null,
  ) => void;
  /** Final score in sets (tournaments scored by sets only). */
  updateScore: (groupIndex: number, matchIndex: number, side: 0 | 1, value: number | null) => void;
  setWalkover: (groupIndex: number, matchIndex: number, absent: 0 | 1 | null) => void;
  drawKnockout: () => void;
  /** Deletes the bracket's draw (only without results). */
  deleteKnockoutDraw: () => void;
  moveKnockoutSlot: (position: number, slot: BracketSlot) => void;
  updateKnockoutSet: (
    round: number,
    matchIndex: number,
    setIndex: number,
    side: 0 | 1,
    value: number | null,
  ) => void;
  updateKnockoutScore: (
    round: number,
    matchIndex: number,
    side: 0 | 1,
    value: number | null,
  ) => void;
  setKnockoutWalkover: (round: number, matchIndex: number, absent: 0 | 1 | null) => void;
  /** Day, time and table of a match (all empty removes it). Throws ApiError for the form. */
  setSchedule: (target: ScheduleTarget, schedule: MatchSchedule) => Promise<void>;
  /**
   * Saves the cards and time-out of one side of a match (in a team encounter, of its match
   * `game`). Throws ApiError.
   */
  setCards: (
    target: ScheduleTarget,
    side: 0 | 1,
    cards: GivenCard[],
    game?: number,
  ) => Promise<void>;
  /** Equipos: the toss of an encounter (the side that is ABC; null removes it). Throws ApiError. */
  setToss: (target: ScheduleTarget, abc: 0 | 1 | null) => Promise<void>;
  /** Equipos: a team's lineup for an encounter (ids at A, B, C; null removes it). Throws ApiError. */
  setLineup: (target: ScheduleTarget, side: 0 | 1, players: string[] | null) => Promise<void>;
  /** Equipos: who plays the doubles of an encounter for a team (null removes them). Throws ApiError. */
  setDoubles: (
    target: ScheduleTarget,
    side: 0 | 1,
    players: [string, string] | null,
  ) => Promise<void>;
  /**
   * Equipos (copa olímpica): who plays «A o B» (the ABC team) or «X o Y» (the XYZ team) for one
   * side of an encounter (null removes it). Throws ApiError.
   */
  setChosen: (target: ScheduleTarget, side: 0 | 1, player: string | null) => Promise<void>;
  /** Equipos: points of one side in a set of one match (`game`) of an encounter. */
  updateGameSet: (
    target: ScheduleTarget,
    game: number,
    setIndex: number,
    side: 0 | 1,
    value: number | null,
  ) => void;
  /** Equipos: sets won by one side in one match of an encounter (scored by sets only). */
  updateGameScore: (
    target: ScheduleTarget,
    game: number,
    side: 0 | 1,
    value: number | null,
  ) => void;
  /** Equipos: W.O. in one match of an encounter. */
  setGameWalkover: (target: ScheduleTarget, game: number, absent: 0 | 1 | null) => void;
  /** Saves the event's program and the chosen competition's code (null: default). Throws ApiError. */
  saveProgram: (program: Program, code: string | null) => Promise<void>;
}

const EMPTY_CATEGORY: Omit<CategoryView, 'name' | 'category' | 'division'> = {
  modality: 'Individual',
  registered: 0,
  pairs: [],
  teams: [],
  direct: false,
  withoutBracket: [],
  seedIds: [],
  groupStage: null,
  groupRounds: null,
  knockout: null,
  ranking: null,
  singleGroup: false,
  champion: null,
  finished: false,
};

/**
 * A player plays in an Individual competition: they play individual, one of their categories
 * (own or signed up for), and the same gender unless it is mixed. Doubles are played by pairs.
 */
function playsIn(
  player: Player,
  competition: Pick<CategoryView, 'modality' | 'category' | 'division'>,
) {
  if (competition.modality !== 'Individual' || !player.modalities.individual) return false;
  if (!categoriesOf(player).includes(competition.category)) return false;
  if (competition.division === 'Mixto') return true;
  return player.gender === (competition.division === 'Femenino' ? 'F' : 'M');
}

/** The view the pages show: the tournament with one competition (category + division). */
export function viewOf(data: TournamentData, key: string): TournamentView {
  const found = data.categories.find((entry) => entry.name === key);
  const competition = found ?? {
    ...EMPTY_CATEGORY,
    name: key,
    category: '',
    division: 'Mixto' as const,
  };
  const teamRanked = teamSize(data.settings.teamSystem).positions;
  return {
    id: data.id,
    name: data.name,
    ownerId: data.ownerId,
    settings: data.settings,
    category: key,
    competition: {
      modality: competition.modality,
      category: competition.category,
      division: competition.division,
    },
    players: found ? data.players.filter((player) => playsIn(player, found)) : [],
    pairs: competition.pairs.toSorted(
      (a, b) => (participantRanking(b) ?? -1) - (participantRanking(a) ?? -1),
    ),
    direct: competition.direct,
    withoutBracket: competition.withoutBracket,
    // Seeded by the sum of their best rankings (3, or 2 in Corbillon).
    teams: competition.teams.toSorted(
      (a, b) =>
        (participantRanking(b, teamRanked) ?? -1) - (participantRanking(a, teamRanked) ?? -1),
    ),
    allPlayers: data.players,
    allPairs: data.pairs,
    allTeams: data.teams,
    nextBib: data.nextBib,
    seedIds: competition.seedIds,
    groupStage: competition.groupStage,
    groupRounds: competition.groupRounds,
    knockout: competition.knockout,
    ranking: competition.ranking,
    singleGroup: competition.singleGroup,
    champion: competition.champion,
    finished: competition.finished,
  };
}
/** Applies `change` to one category's competition (for instant local updates). */
function onCategory(
  data: TournamentData,
  category: string,
  change: (competition: CategoryView) => CategoryView,
): TournamentData {
  return {
    ...data,
    categories: data.categories.map((entry) => (entry.name === category ? change(entry) : entry)),
  };
}

/** One side of a final score changed (sets only), so typing feels instant. */
function withScore<T extends GameResult>(result: T, side: 0 | 1, value: number | null): T {
  const score = result.score ?? [null, null];
  return { ...result, score: side === 0 ? [value, score[1]] : [score[0], value] };
}

/** One set's score changed, so typing feels instant while the request is on its way. */
function withSetScore<T extends GameResult>(
  result: T,
  setIndex: number,
  side: 0 | 1,
  value: number | null,
): T {
  return {
    ...result,
    sets: result.sets.map((set, index) => {
      if (index !== setIndex) return set;
      return side === 0 ? [value, set[1]] : [set[0], value];
    }),
  };
}

/** Applies `change` to one group match of a category. */
function withGroupMatch(
  competition: CategoryView,
  groupIndex: number,
  matchIndex: number,
  change: (result: MatchResult) => MatchResult,
): CategoryView {
  const { groupStage } = competition;
  if (!groupStage) return competition;
  return {
    ...competition,
    groupStage: {
      ...groupStage,
      groups: groupStage.groups.map((group, gi) =>
        gi !== groupIndex
          ? group
          : {
              ...group,
              matches: group.matches.map((match, mi) =>
                mi !== matchIndex ? match : { ...match, result: change(match.result) },
              ),
            },
      ),
    },
  };
}

/** Applies `change` to one knockout match (match 1 of the last round = 3rd place). */
function withKnockoutMatch(
  competition: CategoryView,
  round: number,
  matchIndex: number,
  change: (result: MatchResult) => MatchResult,
): CategoryView {
  const { knockout } = competition;
  if (!knockout) return competition;
  const update = (match: KnockoutMatchView) => ({ ...match, result: change(match.result) });
  if (knockout.thirdPlace && round === knockout.rounds.length - 1 && matchIndex === 1) {
    return { ...competition, knockout: { ...knockout, thirdPlace: update(knockout.thirdPlace) } };
  }
  return {
    ...competition,
    knockout: {
      ...knockout,
      rounds: knockout.rounds.map((matches, ri) =>
        ri !== round
          ? matches
          : matches.map((match, mi) => (mi !== matchIndex ? match : update(match))),
      ),
    },
  };
}

/**
 * Applies `change` to one match of a team encounter (group or knockout), so typing its sets
 * feels instant.
 */
function withEncounterGame(
  competition: CategoryView,
  target: ScheduleTarget,
  game: number,
  change: (result: GameResult) => GameResult,
): CategoryView {
  const update = <T extends MatchView | KnockoutMatchView>(match: T): T =>
    match.encounter
      ? {
          ...match,
          encounter: {
            ...match.encounter,
            games: match.encounter.games.map((entry) =>
              entry.index === game ? { ...entry, result: change(entry.result) } : entry,
            ),
          },
        }
      : match;
  if (target.phase === 'groups') {
    const { groupStage } = competition;
    if (!groupStage) return competition;
    return {
      ...competition,
      groupStage: {
        ...groupStage,
        groups: groupStage.groups.map((group, gi) =>
          gi !== target.groupIndex
            ? group
            : {
                ...group,
                matches: group.matches.map((match, mi) =>
                  mi === target.matchIndex ? update(match) : match,
                ),
              },
        ),
      },
    };
  }
  const { knockout } = competition;
  if (!knockout) return competition;
  const { round, matchIndex } = target;
  if (knockout.thirdPlace && round === knockout.rounds.length - 1 && matchIndex === 1) {
    return { ...competition, knockout: { ...knockout, thirdPlace: update(knockout.thirdPlace) } };
  }
  return {
    ...competition,
    knockout: {
      ...knockout,
      rounds: knockout.rounds.map((matches, ri) =>
        ri !== round
          ? matches
          : matches.map((match, mi) => (mi === matchIndex ? update(match) : match)),
      ),
    },
  };
}

export type TournamentState =
  | { status: 'loading' }
  | { status: 'error'; message: string; retry: () => void }
  | { status: 'ready'; tournament: Tournament };

/** Where the competition last chosen in a tournament is kept, so a reload stays on it. */
const chosenKey = (tournamentId: string) => `torneo:${tournamentId}:competencia`;

/** The competition last chosen in this tournament on this browser (null: none, or no storage). */
function rememberedCompetition(tournamentId: string): string | null {
  try {
    return localStorage.getItem(chosenKey(tournamentId));
  } catch {
    return null;
  }
}

/** Keeps the competition chosen (storage blocked, e.g. private mode: it just isn't kept). */
function rememberCompetition(tournamentId: string, competition: string): void {
  try {
    localStorage.setItem(chosenKey(tournamentId), competition);
  } catch {
    // Nothing to do: the choice still works until the page is reloaded.
  }
}

const messageOf = (error: unknown) =>
  error instanceof ApiError ? error.message : 'Ocurrió un error inesperado.';

/**
 * Loads a tournament from the API and exposes its actions. Changes are sent one after
 * another (in order); the screen takes the server's data once nothing is pending, so fast
 * typing in the score boxes never jumps back.
 */
export function useTournament(
  tournamentId: string,
  /**
   * Competition to show first (e.g. the one a print page is for). Without it, the one last
   * chosen in this tournament (modality, division and category stay after a reload).
   */
  initialCompetition: string | null = null,
): TournamentState {
  const { user } = useAuth();
  const [data, setData] = useState<TournamentData | null>(null);
  const remember = initialCompetition === null;
  const [chosen, setChosen] = useState<string | null>(() =>
    remember ? rememberedCompetition(tournamentId) : initialCompetition,
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);

  useEffect(() => {
    let active = true;
    tournamentsApi.get(tournamentId).then(
      (loaded) => {
        if (!active) return;
        setData(loaded);
        setLoadError(null);
      },
      (error: unknown) => {
        if (active) setLoadError(messageOf(error));
      },
    );
    return () => {
      active = false;
    };
  }, [tournamentId, attempt]);

  /** Runs a change after the previous ones; applies the result when nothing else is pending. */
  const mutate = useCallback(
    async (
      run: () => Promise<TournamentData>,
      optimistic?: (current: TournamentData) => TournamentData,
    ): Promise<void> => {
      if (optimistic) setData((current) => current && optimistic(current));
      pending.current++;
      const task = queue.current.then(run);
      queue.current = task.catch(() => undefined);
      try {
        const next = await task;
        pending.current--;
        if (pending.current === 0) setData(next);
      } catch (error) {
        pending.current--;
        // Resync with the server (an optimistic change may not have been saved).
        if (pending.current === 0) {
          tournamentsApi.get(tournamentId).then(setData, () => undefined);
        }
        throw error;
      }
    },
    [tournamentId],
  );

  /** For actions without their own form: a failure goes to the banner. */
  const fire = useCallback((promise: Promise<void>) => {
    promise.then(
      () => {
        setActionError(null);
      },
      (error: unknown) => {
        setActionError(messageOf(error));
      },
    );
  }, []);

  if (loadError && !data) {
    return {
      status: 'error',
      message: loadError,
      retry: () => {
        setLoadError(null);
        setAttempt((value) => value + 1);
      },
    };
  }
  if (!data) return { status: 'loading' };

  const id = tournamentId;
  // Only competitions with registered players are offered (all of them while nobody is
  // registered); doubles and teams always, as their pairs and teams are formed there (in
  // Parejas, Equipos). The chosen one, or the first offered (also when the chosen one empties).
  const withPlayers = data.categories.filter((competition) => competition.registered > 0);
  const offered = (
    withPlayers.length > 0
      ? data.categories.filter(
          (competition) =>
            competition.registered > 0 ||
            isDirectKnockout(competition) ||
            isTeamCompetition(competition),
        )
      : data.categories
  ).map(({ name, modality, category, division, registered }) => ({
    name,
    modality,
    category,
    division,
    registered,
  }));
  const keys = offered.map((competition) => competition.name);
  // A chosen division that is gone (Masculino changed to Mixto…) stays on the same category
  // (and modality).
  const chosenCompetition = data.categories.find((competition) => competition.name === chosen);
  const sameCategory = offered.find((competition) =>
    chosenCompetition
      ? competition.modality === chosenCompetition.modality &&
        competition.category === chosenCompetition.category
      : chosen?.startsWith(`${competition.category} · `) === true,
  )?.name;
  const category =
    chosen !== null && keys.includes(chosen) ? chosen : (sameCategory ?? keys.at(0) ?? '');
  const local =
    (change: (competition: CategoryView) => CategoryView) => (current: TournamentData) =>
      onCategory(current, category, change);

  return {
    status: 'ready',
    tournament: {
      view: viewOf(data, category),
      data,
      canEdit:
        user !== null &&
        (user.role === 'superusuario' || (user.id === data.ownerId && canOrganize(user))),
      readOnly: user !== null && user.id === data.ownerId && !canOrganize(user),
      competitions: offered,
      selectCategory: (competition) => {
        setChosen(competition);
        if (remember) rememberCompetition(id, competition);
      },
      actionError,
      dismissActionError: () => {
        setActionError(null);
      },
      updateSettings: (settings) => mutate(() => tournamentsApi.updateSettings(id, settings)),
      deleteTournament: async () => {
        await tournamentsApi.remove(id);
      },
      addPlayer: async (entry) => {
        const result: { added?: Player } = {};
        await mutate(async () => {
          const response = await tournamentsApi.addPlayer(id, entry);
          result.added = response.added;
          return response.view;
        });
        if (!result.added) throw new ApiError(500, 'El servidor no devolvió el jugador inscrito.');
        return result.added;
      },
      updatePlayer: (playerId, entry) =>
        mutate(() => tournamentsApi.updatePlayer(id, playerId, entry)),
      removePlayer: (playerId) => mutate(() => tournamentsApi.removePlayer(id, playerId)),
      removeAllPlayers: () => mutate(() => tournamentsApi.removeAllPlayers(id)),
      addPair: (modality, playerIds, pairCategory) =>
        mutate(
          async () => (await tournamentsApi.addPair(id, modality, playerIds, pairCategory)).view,
        ),
      updatePair: (pairId, playerIds, pairCategory) =>
        mutate(() => tournamentsApi.updatePair(id, pairId, playerIds, pairCategory)),
      removePair: (pairId) => mutate(() => tournamentsApi.removePair(id, pairId)),
      addTeam: (playerIds, teamCategory) =>
        mutate(async () => (await tournamentsApi.addTeam(id, playerIds, teamCategory)).view),
      updateTeam: (teamId, playerIds, teamCategory) =>
        mutate(() => tournamentsApi.updateTeam(id, teamId, playerIds, teamCategory)),
      removeTeam: (teamId) => mutate(() => tournamentsApi.removeTeam(id, teamId)),
      previewSheets: (files) => tournamentsApi.previewSheets(id, files),
      importSheets: async (files) => {
        // What was imported (the counts), besides the new view.
        const done: { result?: SheetImport } = {};
        await mutate(async () => {
          const { view, ...counts } = await tournamentsApi.importSheets(id, files);
          done.result = counts;
          return view;
        });
        if (!done.result) throw new Error('No se pudo importar.');
        return done.result;
      },
      previewDraw: (groupSize) => tournamentsApi.previewDraw(id, category, groupSize),
      drawGroups: (groupSize) => mutate(() => tournamentsApi.drawGroups(id, category, groupSize)),
      deleteGroupDraw: () => mutate(() => tournamentsApi.deleteGroupDraw(id, category)),
      setGroupPlayers: (groupIndex, playerIds) =>
        mutate(() => tournamentsApi.setGroupPlayers(id, category, groupIndex, playerIds)),
      addGroup: (playerIds) => mutate(() => tournamentsApi.addGroup(id, category, playerIds)),
      setTieOrder: (groupIndex, playerIds) =>
        mutate(() => tournamentsApi.setTieOrder(id, category, groupIndex, playerIds)),
      drawNextGroupRound: () => mutate(() => tournamentsApi.drawNextGroupRound(id, category)),
      deleteLastGroupRound: () => mutate(() => tournamentsApi.deleteLastGroupRound(id, category)),
      updateSet: (groupIndex, matchIndex, setIndex, side, value) => {
        fire(
          mutate(
            () =>
              tournamentsApi.updateSet(id, category, groupIndex, matchIndex, setIndex, side, value),
            local((competition) =>
              withGroupMatch(competition, groupIndex, matchIndex, (result) =>
                withSetScore(result, setIndex, side, value),
              ),
            ),
          ),
        );
      },
      updateScore: (groupIndex, matchIndex, side, value) => {
        fire(
          mutate(
            () => tournamentsApi.updateScore(id, category, groupIndex, matchIndex, side, value),
            local((competition) =>
              withGroupMatch(competition, groupIndex, matchIndex, (result) =>
                withScore(result, side, value),
              ),
            ),
          ),
        );
      },
      setWalkover: (groupIndex, matchIndex, absent) => {
        fire(
          mutate(() => tournamentsApi.setWalkover(id, category, groupIndex, matchIndex, absent)),
        );
      },
      drawKnockout: () => {
        fire(mutate(() => tournamentsApi.drawKnockout(id, category)));
      },
      deleteKnockoutDraw: () => {
        fire(mutate(() => tournamentsApi.deleteKnockoutDraw(id, category)));
      },
      moveKnockoutSlot: (position, slot) => {
        fire(mutate(() => tournamentsApi.moveKnockoutSlot(id, category, position, slot)));
      },
      updateKnockoutSet: (round, matchIndex, setIndex, side, value) => {
        fire(
          mutate(
            () =>
              tournamentsApi.updateKnockoutSet(
                id,
                category,
                round,
                matchIndex,
                setIndex,
                side,
                value,
              ),
            local((competition) =>
              withKnockoutMatch(competition, round, matchIndex, (result) =>
                withSetScore(result, setIndex, side, value),
              ),
            ),
          ),
        );
      },
      updateKnockoutScore: (round, matchIndex, side, value) => {
        fire(
          mutate(
            () => tournamentsApi.updateKnockoutScore(id, category, round, matchIndex, side, value),
            local((competition) =>
              withKnockoutMatch(competition, round, matchIndex, (result) =>
                withScore(result, side, value),
              ),
            ),
          ),
        );
      },
      setKnockoutWalkover: (round, matchIndex, absent) => {
        fire(
          mutate(() => tournamentsApi.setKnockoutWalkover(id, category, round, matchIndex, absent)),
        );
      },
      setSchedule: (target, schedule) =>
        mutate(() => tournamentsApi.setSchedule(id, category, target, schedule)),
      setCards: (target, side, cards, game) =>
        mutate(() => tournamentsApi.setCards(id, category, target, side, cards, game)),
      setToss: (target, abc) => mutate(() => tournamentsApi.setToss(id, category, target, abc)),
      setLineup: (target, side, players) =>
        mutate(() => tournamentsApi.setLineup(id, category, target, side, players)),
      setDoubles: (target, side, players) =>
        mutate(() => tournamentsApi.setDoubles(id, category, target, side, players)),
      setChosen: (target, side, player) =>
        mutate(() => tournamentsApi.setChosen(id, category, target, side, player)),
      updateGameSet: (target, game, setIndex, side, value) => {
        fire(
          mutate(
            () => tournamentsApi.updateGameSet(id, category, target, game, setIndex, side, value),
            local((competition) =>
              withEncounterGame(competition, target, game, (result) =>
                withSetScore(result, setIndex, side, value),
              ),
            ),
          ),
        );
      },
      updateGameScore: (target, game, side, value) => {
        fire(
          mutate(
            () => tournamentsApi.updateGameScore(id, category, target, game, side, value),
            local((competition) =>
              withEncounterGame(competition, target, game, (result) =>
                withScore(result, side, value),
              ),
            ),
          ),
        );
      },
      setGameWalkover: (target, game, absent) => {
        fire(mutate(() => tournamentsApi.setGameWalkover(id, category, target, game, absent)));
      },
      saveProgram: (program, code) =>
        mutate(() => tournamentsApi.saveProgram(id, category, program, code)),
    },
  };
}
