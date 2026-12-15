// Tournament endpoints of TournamentSystem-backend (one function per route). Every change
// returns the whole tournament (every category); groups and bracket go under a category.
import { request } from './client.ts';
import type {
  BracketSlot,
  CategoryMap,
  CodeMap,
  DrawPreview,
  ImportPreview,
  GivenCard,
  LeagueMap,
  MatchSchedule,
  NewPlayer,
  Pair,
  PairModality,
  Player,
  PlayerUpdate,
  Program,
  ScheduleTarget,
  SettingsUpdate,
  Team,
  TournamentData,
  TournamentSummary,
} from './types.ts';

const base = (id: string) => `/torneos/${encodeURIComponent(id)}`;
/** A category's competition: groups and bracket of that category only. */
const stage = (id: string, category: string) =>
  `${base(id)}/categorias/${encodeURIComponent(category)}`;

export const tournamentsApi = {
  list: () => request<TournamentSummary[]>('GET', '/torneos'),

  /** Creates a tournament with every setting of the creation wizard. */
  create: (settings: SettingsUpdate) => request<TournamentData>('POST', '/torneos', settings),

  get: (id: string) => request<TournamentData>('GET', base(id)),

  remove: (id: string) => request<null>('DELETE', base(id)),

  updateSettings: (id: string, settings: SettingsUpdate) =>
    request<TournamentData>('PUT', `${base(id)}/configuracion`, settings),

  addPlayer: (id: string, entry: NewPlayer) =>
    request<{ view: TournamentData; added: Player }>('POST', `${base(id)}/participantes`, entry),

  updatePlayer: (id: string, playerId: string, entry: PlayerUpdate) =>
    request<TournamentData>(
      'PUT',
      `${base(id)}/participantes/${encodeURIComponent(playerId)}`,
      entry,
    ),

  /** Removes every player (and every draw), while there are no results. */
  removeAllPlayers: (id: string) => request<TournamentData>('DELETE', `${base(id)}/participantes`),

  removePlayer: (id: string, playerId: string) =>
    request<TournamentData>('DELETE', `${base(id)}/participantes/${encodeURIComponent(playerId)}`),

  /**
   * A pair made by hand (two leagues or two categories), in the category chosen: without one,
   * the older of its players' own ones. Never younger than that.
   */
  addPair: (id: string, modality: PairModality, playerIds: [string, string], category?: string) =>
    request<{ view: TournamentData; added: Pair }>('POST', `${base(id)}/parejas`, {
      modality,
      playerIds,
      category,
    }),

  /**
   * Changes a pair's players (once in its bracket, a replacement) and/or its category (kept
   * when not sent).
   */
  updatePair: (id: string, pairId: string, playerIds: [string, string], category?: string) =>
    request<TournamentData>('PUT', `${base(id)}/parejas/${encodeURIComponent(pairId)}`, {
      playerIds,
      category,
    }),

  /** Separates a pair (its players stay registered). */
  removePair: (id: string, pairId: string) =>
    request<TournamentData>('DELETE', `${base(id)}/parejas/${encodeURIComponent(pairId)}`),

  /** Forms the pairs the registered players' DB/DX labels give (those without a pair). */
  formLabelPairs: (id: string) =>
    request<{ view: TournamentData; formed: number; warnings: string[] }>(
      'POST',
      `${base(id)}/parejas/desde-etiquetas`,
    ),

  /**
   * A team made by hand (2 to 4 players, as the system allows; all men or all women), in the
   * category chosen: without one, the oldest of its players' own ones.
   */
  addTeam: (id: string, playerIds: string[], category?: string) =>
    request<{ view: TournamentData; added: Team }>('POST', `${base(id)}/equipos`, {
      playerIds,
      category,
    }),

  /** Changes a team's players (once in its groups, only replacements) and/or its category. */
  updateTeam: (id: string, teamId: string, playerIds: string[], category?: string) =>
    request<TournamentData>('PUT', `${base(id)}/equipos/${encodeURIComponent(teamId)}`, {
      playerIds,
      category,
    }),

  /** Dissolves a team (its players stay registered); not once it is in its groups. */
  removeTeam: (id: string, teamId: string) =>
    request<TournamentData>('DELETE', `${base(id)}/equipos/${encodeURIComponent(teamId)}`),

  /** Forms the teams the registered players' TEAM codes give (those in no team yet). */
  formLabelTeams: (id: string) =>
    request<{ view: TournamentData; formed: number; warnings: string[] }>(
      'POST',
      `${base(id)}/equipos/desde-etiquetas`,
    ),

  /**
   * How the server reads the spreadsheet rows (cells of the first sheet), without importing.
   * `categoryMap` says where each category of the file goes; `codeMap`, the code written for
   * each invalid league code of the file; `leagueMap`, which leagues of the file are another.
   */
  previewImport: (
    id: string,
    rows: string[][],
    categoryMap: CategoryMap,
    codeMap: CodeMap,
    leagueMap: LeagueMap,
  ) =>
    request<ImportPreview>('POST', `${base(id)}/participantes/importar`, {
      rows,
      categoryMap,
      codeMap,
      leagueMap,
      dryRun: true,
    }),

  importPlayers: (
    id: string,
    rows: string[][],
    categoryMap: CategoryMap,
    codeMap: CodeMap,
    leagueMap: LeagueMap,
  ) =>
    request<{ view: TournamentData; added: Player[] }>(
      'POST',
      `${base(id)}/participantes/importar`,
      { rows, categoryMap, codeMap, leagueMap },
    ),

  previewDraw: (id: string, category: string, groupSize: number) =>
    request<DrawPreview>(
      'GET',
      `${stage(id, category)}/grupos/vista-previa?tamano=${String(groupSize)}`,
    ),

  drawGroups: (id: string, category: string, groupSize: number) =>
    request<TournamentData>('POST', `${stage(id, category)}/grupos/sorteo`, { groupSize }),

  /**
   * Deletes the group draw (and the bracket drawn from it): only while no group match has a
   * result.
   */
  deleteGroupDraw: (id: string, category: string) =>
    request<TournamentData>('DELETE', `${stage(id, category)}/grupos/sorteo`),

  setGroupPlayers: (id: string, category: string, groupIndex: number, playerIds: string[]) =>
    request<TournamentData>(
      'PUT',
      `${stage(id, category)}/grupos/${String(groupIndex)}/jugadores`,
      { playerIds },
    ),

  /** A group added by hand, at the end (3-6 players taken from other groups or without one). */
  addGroup: (id: string, category: string, playerIds: string[]) =>
    request<TournamentData>('POST', `${stage(id, category)}/grupos`, { playerIds }),

  /** Order (best first) drawn for a tie nothing breaks; an empty list removes it. */
  setTieOrder: (id: string, category: string, groupIndex: number, playerIds: string[]) =>
    request<TournamentData>(
      'PUT',
      `${stage(id, category)}/grupos/${String(groupIndex)}/desempate`,
      { playerIds },
    ),

  updateSet: (
    id: string,
    category: string,
    groupIndex: number,
    matchIndex: number,
    setIndex: number,
    side: 0 | 1,
    value: number | null,
  ) =>
    request<TournamentData>(
      'PUT',
      `${stage(id, category)}/grupos/${String(groupIndex)}/partidos/${String(matchIndex)}/sets/${String(setIndex)}`,
      { side, value },
    ),

  /** Final score in sets (tournaments scored by sets only). */
  updateScore: (
    id: string,
    category: string,
    groupIndex: number,
    matchIndex: number,
    side: 0 | 1,
    value: number | null,
  ) =>
    request<TournamentData>(
      'PUT',
      `${stage(id, category)}/grupos/${String(groupIndex)}/partidos/${String(matchIndex)}/marcador`,
      { side, value },
    ),

  setWalkover: (
    id: string,
    category: string,
    groupIndex: number,
    matchIndex: number,
    absent: 0 | 1 | null,
  ) =>
    request<TournamentData>(
      'PUT',
      `${stage(id, category)}/grupos/${String(groupIndex)}/partidos/${String(matchIndex)}/wo`,
      { absent },
    ),

  /** «Grupos sucesivos»: draws the next round of groups (or the final group). */
  drawNextGroupRound: (id: string, category: string) =>
    request<TournamentData>('POST', `${stage(id, category)}/grupos/siguiente-ronda`),

  /** «Grupos sucesivos»: deletes the last round drawn (not the 1st; only without results). */
  deleteLastGroupRound: (id: string, category: string) =>
    request<TournamentData>('DELETE', `${stage(id, category)}/grupos/siguiente-ronda`),

  drawKnockout: (id: string, category: string) =>
    request<TournamentData>('POST', `${stage(id, category)}/llaves/sorteo`),

  /** Deletes the bracket's draw (only while it has no results). */
  deleteKnockoutDraw: (id: string, category: string) =>
    request<TournamentData>('DELETE', `${stage(id, category)}/llaves/sorteo`),

  moveKnockoutSlot: (id: string, category: string, position: number, slot: BracketSlot) =>
    request<TournamentData>('PUT', `${stage(id, category)}/llaves/posiciones/${String(position)}`, {
      slot,
    }),

  updateKnockoutSet: (
    id: string,
    category: string,
    round: number,
    matchIndex: number,
    setIndex: number,
    side: 0 | 1,
    value: number | null,
  ) =>
    request<TournamentData>(
      'PUT',
      `${stage(id, category)}/llaves/rondas/${String(round)}/partidos/${String(matchIndex)}/sets/${String(setIndex)}`,
      { side, value },
    ),

  updateKnockoutScore: (
    id: string,
    category: string,
    round: number,
    matchIndex: number,
    side: 0 | 1,
    value: number | null,
  ) =>
    request<TournamentData>(
      'PUT',
      `${stage(id, category)}/llaves/rondas/${String(round)}/partidos/${String(matchIndex)}/marcador`,
      { side, value },
    ),

  setKnockoutWalkover: (
    id: string,
    category: string,
    round: number,
    matchIndex: number,
    absent: 0 | 1 | null,
  ) =>
    request<TournamentData>(
      'PUT',
      `${stage(id, category)}/llaves/rondas/${String(round)}/partidos/${String(matchIndex)}/wo`,
      { absent },
    ),

  /** The event's program (one grid for every category), saved from a competition, and its code. */
  saveProgram: (id: string, category: string, program: Program, code: string | null) =>
    request<TournamentData>('PUT', `${stage(id, category)}/programacion/grilla`, {
      program,
      code,
    }),

  /** Day, time and table of a group or knockout match (all empty removes it). */
  setSchedule: (id: string, category: string, target: ScheduleTarget, schedule: MatchSchedule) =>
    request<TournamentData>('PUT', `${stage(id, category)}/programacion`, {
      ...target,
      ...schedule,
    }),

  /**
   * Cards and time-out of one side of a group or knockout match; in a team encounter, of one
   * of its matches (`game`, 0-4).
   */
  setCards: (
    id: string,
    category: string,
    target: ScheduleTarget,
    side: 0 | 1,
    cards: GivenCard[],
    game?: number,
  ) =>
    request<TournamentData>('PUT', `${stage(id, category)}/tarjetas`, {
      ...target,
      side,
      cards,
      ...(game === undefined ? {} : { game }),
    }),

  /**
   * The toss of an encounter: which side of the match is the ABC team (0 or 1); null takes it
   * out (only with nothing entered).
   */
  setToss: (id: string, category: string, target: ScheduleTarget, abc: 0 | 1 | null) =>
    request<TournamentData>('PUT', `${stage(id, category)}/encuentros/sorteo`, {
      ...target,
      abc,
    }),

  /**
   * The lineup a team handed in for an encounter: player ids at A, B, C (X, Y, Z), in that
   * order; null takes it out.
   */
  setLineup: (
    id: string,
    category: string,
    target: ScheduleTarget,
    side: 0 | 1,
    players: string[] | null,
  ) =>
    request<TournamentData>('PUT', `${stage(id, category)}/encuentros/alineacion`, {
      ...target,
      side,
      players,
    }),

  /** Who plays the doubles of an encounter for a team (two ids); null takes them out. */
  setDoubles: (
    id: string,
    category: string,
    target: ScheduleTarget,
    side: 0 | 1,
    players: [string, string] | null,
  ) =>
    request<TournamentData>('PUT', `${stage(id, category)}/encuentros/dobles`, {
      ...target,
      side,
      players,
    }),

  /**
   * Copa olímpica: who plays «A o B» (the ABC team, match 4) or «X o Y» (the XYZ team, match
   * 5) for one side of an encounter (A or B, X or Y of its lineup); null takes it out.
   */
  setChosen: (
    id: string,
    category: string,
    target: ScheduleTarget,
    side: 0 | 1,
    player: string | null,
  ) =>
    request<TournamentData>('PUT', `${stage(id, category)}/encuentros/eleccion`, {
      ...target,
      side,
      player,
    }),

  /** Points of one side in a set of one match (`game`, 0-4) of an encounter. */
  updateGameSet: (
    id: string,
    category: string,
    target: ScheduleTarget,
    game: number,
    setIndex: number,
    side: 0 | 1,
    value: number | null,
  ) =>
    request<TournamentData>(
      'PUT',
      `${stage(id, category)}/encuentros/partidos/${String(game)}/sets/${String(setIndex)}`,
      { ...target, side, value },
    ),

  /** Sets won by one side in one match of an encounter (tournaments scored by sets only). */
  updateGameScore: (
    id: string,
    category: string,
    target: ScheduleTarget,
    game: number,
    side: 0 | 1,
    value: number | null,
  ) =>
    request<TournamentData>(
      'PUT',
      `${stage(id, category)}/encuentros/partidos/${String(game)}/marcador`,
      { ...target, side, value },
    ),

  /** A player (or the doubles) of one match of an encounter didn't show up; null undoes it. */
  setGameWalkover: (
    id: string,
    category: string,
    target: ScheduleTarget,
    game: number,
    absent: 0 | 1 | null,
  ) =>
    request<TournamentData>(
      'PUT',
      `${stage(id, category)}/encuentros/partidos/${String(game)}/wo`,
      { ...target, absent },
    ),
};
