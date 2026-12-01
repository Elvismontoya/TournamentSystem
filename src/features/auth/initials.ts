/** "AS" from "Ana Sánchez" (one letter for a single name): the account's picture. */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((part) => part.charAt(0).toLocaleUpperCase('es'))
    .join('');
}
