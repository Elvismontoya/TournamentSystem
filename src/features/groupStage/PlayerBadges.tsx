/** Player's position inside the group (1-4): the numbers used by the match order (1-3, 2-4…). */
export function GroupPosition({ value }: { value: number }) {
  return (
    <span
      title="Posición en el grupo"
      className="grid size-5 shrink-0 place-items-center rounded bg-neutral-800 font-display text-[11px] font-semibold text-neutral-300"
    >
      {value}
    </span>
  );
}

/**
 * Player's registration number ("Nr."), fixed for the whole tournament; a pair shows both
 * players' ("12 / 15"). A team has none (only its code, if any): nothing is shown for ''.
 */
export function PlayerBib({
  value,
  highlight = false,
}: {
  value: number | string;
  highlight?: boolean;
}) {
  if (value === '') return null;
  return (
    <span
      title="Número del jugador (Nr.)"
      className={`inline-grid h-5 min-w-7 shrink-0 place-items-center rounded px-1 font-mono text-[11px] font-medium tabular-nums ${
        highlight
          ? 'bg-yellow-300 font-bold text-neutral-950 ring-2 ring-yellow-300/40'
          : 'bg-primary-500/15 text-primary-200'
      }`}
    >
      {value}
    </span>
  );
}
