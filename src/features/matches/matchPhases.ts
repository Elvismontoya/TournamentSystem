// Partidos has one page per phase: "Grupos" (the group matches) and "Llaves" (the bracket's,
// round by round). Each one is a route: partidos/grupos, partidos/llaves.

import { isDirectKnockout, type TournamentView } from '../../api/types.ts';

export type MatchPhase = 'grupos' | 'llaves';

export const MATCH_PHASE_LABEL: Record<MatchPhase, string> = {
  grupos: 'Grupos',
  llaves: 'Llaves',
};

type PhaseView = Pick<TournamentView, 'competition' | 'singleGroup' | 'groupStage' | 'knockout'>;

/** The phases a competition plays: doubles only the bracket; a single group only groups. */
export function matchPhasesOf(view: PhaseView): MatchPhase[] {
  if (isDirectKnockout(view.competition)) return ['llaves'];
  if (view.singleGroup) return ['grupos'];
  return ['grupos', 'llaves'];
}

/** Where Partidos opens: the bracket once it is drawn and every group match is played. */
export function defaultMatchPhase(view: PhaseView): MatchPhase {
  if (isDirectKnockout(view.competition)) return 'llaves';
  if (view.singleGroup) return 'grupos';
  const groupsOver =
    view.groupStage !== null &&
    view.groupStage.total > 0 &&
    view.groupStage.played === view.groupStage.total;
  return view.knockout && groupsOver ? 'llaves' : 'grupos';
}
