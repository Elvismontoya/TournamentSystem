// Bracket without groups (doubles and mixed doubles): the pairs go straight into it.

import {
  participantDelegation,
  participantName,
  type BracketSlot,
  type Pair,
} from '../../api/types.ts';
import type { SlotInfo } from './BracketView.tsx';
import type { BibResolution } from './ManualBracketEditor.tsx';

/** Smallest bracket (a power of 2) where every pair fits. */
export function directBracketSize(pairs: number): number {
  return 2 ** Math.ceil(Math.log2(Math.max(2, pairs)));
}

/** How a position shows: the pair's seed ("S1") or "Pareja", both names and leagues. */
export function describeDirectSlot(
  pairs: Pair[],
  seedIds: string[],
): (slot: BracketSlot) => SlotInfo {
  return (slot) => {
    if (slot.kind === 'bye') return { label: 'Bye', place: null, player: null };
    if (slot.kind !== 'entry') return { label: '—', place: null, player: null };
    const pair = pairs.find((candidate) => candidate.id === slot.id);
    const seed = seedIds.indexOf(slot.id);
    return {
      label: seed === -1 ? 'Pareja' : `S${String(seed + 1)}`,
      place: null,
      player: pair
        ? {
            name: participantName(pair),
            delegation: participantDelegation(pair),
            bib: pair.members[0].bib,
          }
        : null,
    };
  };
}

/** The pair of the player with this Nr. (either of its two players). */
export function resolveDirectBib(pairs: Pair[], modality: string): (bib: number) => BibResolution {
  return (bib) => {
    const pair = pairs.find((candidate) => candidate.members.some((player) => player.bib === bib));
    if (!pair) {
      return {
        error: `El Nr. ${String(bib)} no es de ningún jugador con pareja en ${modality.toLowerCase()} de esta categoría.`,
      };
    }
    return { slot: { kind: 'entry', id: pair.id } };
  };
}
