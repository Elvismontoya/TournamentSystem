// Teams (Equipos): how they are named, which can still change, and what the form checks before
// sending (the server checks it all again).

import type { Player, Team, TeamSystem, TournamentData } from '../../api/types.ts';
import { teamSize, TEAM_SYSTEM_NAME } from '../../api/types.ts';
import { categoryAge, groupedCategoryOf } from './pairs.ts';

/** "Equipos femenino · U13". */
export function teamCompetitionName(
  team: Pick<Team, 'category'> & { members: Pick<Player, 'gender'>[] },
): string {
  const branch = team.members.at(0)?.gender === 'F' ? 'femenino' : 'masculino';
  return `Equipos ${branch} · ${team.category}`;
}

/**
 * The youngest category some players can play together: the oldest of their own ones (nobody
 * plays down). Null if one has no category.
 */
export function lowestTeamCategory(players: Player[]): string | null {
  let oldest: string | null = null;
  for (const player of players) {
    if (player.category === null) return null;
    const own = groupedCategoryOf(player.category);
    if (oldest === null || categoryAge(own) > categoryAge(oldest)) oldest = own;
  }
  return oldest;
}

/** Ids of the teams already in their groups (they can't be dissolved). */
export function teamsInGroups(data: TournamentData): Set<string> {
  const ids = new Set<string>();
  for (const competition of data.categories) {
    if (competition.modality !== 'Equipos') continue;
    for (const group of competition.groupStage?.groups ?? []) {
      for (const team of group.players) ids.add(team.id);
    }
  }
  return ids;
}

/** Players with a TEAM code (from the list) who are in no team yet. */
export function teamlessCodes(players: Player[], teams: Team[]): number {
  const inTeam = new Set(teams.flatMap((team) => team.members.map((member) => member.id)));
  return players.filter((player) => player.modalities.team !== null && !inTeam.has(player.id))
    .length;
}

/** What is wrong with these players as a team (as the server checks it), or null. */
export function teamProblem(system: TeamSystem, players: Player[]): string | null {
  const { min, max } = teamSize(system);
  if (players.length < min || players.length > max) {
    return `En la ${TEAM_SYSTEM_NAME[system]} un equipo tiene de ${String(min)} a ${String(max)} jugadores.`;
  }
  const missing = players.find((player) => player.gender === null);
  if (missing) return `Falta el género (F o M) de ${missing.name}.`;
  if (new Set(players.map((player) => player.gender)).size > 1) {
    return 'Un equipo es de hombres o de mujeres: no hay equipos mixtos.';
  }
  return null;
}
