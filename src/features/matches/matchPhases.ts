// Partidos has one page per phase: "Grupos" (the group matches) and "Llaves" (the bracket's,
// round by round). Each one is a route: partidos/grupos, partidos/llaves.

import { playsGroupRounds, playsRoundRobin, type TournamentView } from '../../api/types.ts';

export type MatchPhase = 'grupos' | 'llaves';

export const MATCH_PHASE_LABEL: Record<MatchPhase, string> = {
  grupos: 'Grupos',
  llaves: 'Llaves',
};

type PhaseView = Pick<
  TournamentView,
  'direct' | 'singleGroup' | 'groupStage' | 'knockout' | 'settings' | 'competition'
>;

/**
 * Only groups: a single group, «Grupos sucesivos» (rounds of groups up to the final group) or
 * «Todos contra todos» (one group with everyone).
 */
const onlyGroups = (view: PhaseView) =>
  view.singleGroup ||
  playsGroupRounds(view.settings.format, view.competition) ||
  playsRoundRobin(view.settings.format, view.competition);

/**
 * The phases a competition plays: doubles (and 1–2 teams) only the bracket; a single group, or
 * Individual in «Grupos sucesivos» or «Todos contra todos», only groups.
 */
export function matchPhasesOf(view: PhaseView): MatchPhase[] {
  if (view.direct) return ['llaves'];
  if (onlyGroups(view)) return ['grupos'];
  return ['grupos', 'llaves'];
}

/** Where Partidos opens: the bracket once it is drawn and every group match is played. */
export function defaultMatchPhase(view: PhaseView): MatchPhase {
  if (view.direct) return 'llaves';
  if (onlyGroups(view)) return 'grupos';
  const groupsOver =
    view.groupStage !== null &&
    view.groupStage.total > 0 &&
    view.groupStage.played === view.groupStage.total;
  return view.knockout && groupsOver ? 'llaves' : 'grupos';
}
