// Bracket without groups (doubles and mixed doubles; Equipos with 1 or 2 teams, the final): the
// pairs (teams) go straight into it.

import {
  isTeam,
  participantDelegation,
  participantName,
  playersOf,
  type BracketSlot,
  type Participant,
} from '../../api/types.ts';
import type { SlotInfo } from './BracketView.tsx';
import type { BibResolution } from './ManualBracketEditor.tsx';

/** Smallest bracket (a power of 2) where every pair fits. */
export function directBracketSize(pairs: number): number {
  return 2 ** Math.ceil(Math.log2(Math.max(2, pairs)));
}

/**
 * How a position shows: the seed ("S1") or "Pareja"/"Equipo", the names and leagues (a pair's
 * or a team's first player's Nr. finds it in the manual editor).
 */
export function describeDirectSlot(
  entrants: Participant[],
  seedIds: string[],
): (slot: BracketSlot) => SlotInfo {
  return (slot) => {
    if (slot.kind === 'bye') return { label: 'Bye', place: null, player: null };
    if (slot.kind !== 'entry') return { label: '—', place: null, player: null };
    const entrant = entrants.find((candidate) => candidate.id === slot.id);
    const seed = seedIds.indexOf(slot.id);
    return {
      label:
        seed !== -1 ? `S${String(seed + 1)}` : entrant && isTeam(entrant) ? 'Equipo' : 'Pareja',
      place: null,
      player: entrant
        ? {
            name: participantName(entrant),
            delegation: participantDelegation(entrant),
            bib: playersOf(entrant).at(0)?.bib ?? 0,
          }
        : null,
    };
  };
}

/** The pair (team) of the player with this Nr. (any of its players). */
export function resolveDirectBib(
  entrants: Participant[],
  modality: string,
): (bib: number) => BibResolution {
  return (bib) => {
    const entrant = entrants.find((candidate) =>
      playersOf(candidate).some((player) => player.bib === bib),
    );
    if (!entrant) {
      return {
        error:
          modality === 'Equipos'
            ? `El Nr. ${String(bib)} no es de ningún jugador de un equipo de esta competencia.`
            : `El Nr. ${String(bib)} no es de ningún jugador con pareja en ${modality.toLowerCase()} de esta categoría.`,
      };
    }
    return { slot: { kind: 'entry', id: entrant.id } };
  };
}
