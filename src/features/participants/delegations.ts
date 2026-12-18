// Delegations ("ligas") and their codes as the forms check them before sending; the server
// checks the same rules again. Also each player's seed in their competition.

import { playersOf, type Pair, type Participant, type Player, type Team } from '../../api/types.ts';

/** Longest delegation code (same limit as the server). */
export const MAX_CODE_LENGTH = 20;

/** A code as stored: trimmed and uppercase; null when empty. */
export function codeOf(text: string): string | null {
  const code = text.trim().toLocaleUpperCase('es');
  return code === '' ? null : code;
}

/** Delegation name compared ignoring case, accents and extra spaces. */
export function nameKey(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('es')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The code already used by a delegation in the tournament, or null. */
export function knownCode(players: Player[], delegation: string): string | null {
  const name = nameKey(delegation);
  if (name === '') return null;
  return (
    players.find((player) => player.delegationCode !== null && nameKey(player.delegation) === name)
      ?.delegationCode ?? null
  );
}

/** A document as the server keeps it: without spaces, dots nor dashes ("1.023.456-7" → "10234567"). */
export const documentKey = (value: string): string =>
  value.replaceAll(/[\s.\-_]/g, '').toUpperCase();

/**
 * What's wrong with a player's document: not letters and numbers (up to 30), or another player
 * (not `self`) has it. Null when it's fine (or empty).
 */
export function documentProblem(players: Player[], value: string, self?: string): string | null {
  const key = documentKey(value);
  if (key === '') return null;
  if (!/^[A-Z0-9]{1,30}$/.test(key)) return 'Solo letras y números (hasta 30).';
  const owner = players.find((player) => player.id !== self && player.document === key);
  return owner ? `Ya es el documento de ${owner.name}.` : null;
}

/**
 * What's wrong with a delegation code: invalid characters, used by another delegation, or the
 * delegation already has another one. Null when it's fine (or empty).
 */
export function codeProblem(
  players: Player[],
  delegation: string,
  text: string,
  /** The player being edited (left out of the comparison). */
  selfId?: string,
): string | null {
  const code = codeOf(text);
  if (code === null) return null;
  if (!/^[\p{L}\p{N}]+$/u.test(code) || code.length > MAX_CODE_LENGTH) {
    return `Solo letras o números, hasta ${String(MAX_CODE_LENGTH)} (ej.: ANT).`;
  }
  const name = nameKey(delegation);
  for (const other of players) {
    if (other.id === selfId || other.delegationCode === null) continue;
    const sameName = nameKey(other.delegation) === name;
    if (other.delegationCode === code && !sameName) {
      return `El código ${code} ya es de ${other.delegation}.`;
    }
    if (sameName && other.delegationCode !== code) {
      return `${other.delegation} ya tiene el código ${other.delegationCode}.`;
    }
  }
  return null;
}

/**
 * "ANTIOQUIA (ANT)", or just the name when there's no code. A pair (or team) of two leagues
 * shows both ("ANTIOQUIA (ANT) / BOGOTÁ (BOG)").
 */
export function delegationLabel(
  participant: Pick<Player, 'delegation' | 'delegationCode'> | Pair | Team,
): string {
  if ('members' in participant) {
    return [...new Set(participant.members.map((member) => delegationLabel(member)))].join(' / ');
  }
  return participant.delegationCode
    ? `${participant.delegation} (${participant.delegationCode})`
    : participant.delegation;
}

/** Short code of a player's league, or of a pair's ("ANT", "ANT/BOG"); null if none. */
export function delegationCodeOf(participant: Participant): string | null {
  const codes = [
    ...new Set(playersOf(participant).map((player) => player.delegationCode ?? player.delegation)),
  ].filter((code) => code !== '');
  return codes.length === 0 ? null : codes.join('/');
}

/**
 * Seed of each player in their competition: 1 for the best ranking, then in order (players
 * without ranking last, in registration order). `players` come ordered by ranking.
 */
export function seedNumbers(players: Player[]): Map<string, number> {
  return new Map(players.map((player, index) => [player.id, index + 1]));
}
