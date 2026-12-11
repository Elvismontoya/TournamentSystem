import { useState } from 'react';
import type { Player } from '../../api/types.ts';
import { Input } from '../../components/ui/form.tsx';
import { PlayerBib } from '../groupStage/PlayerBadges.tsx';
import { detailsOf, searchPlayers } from './searchPlayers.ts';

const MAX_SUGGESTIONS = 8;

/**
 * Finds a player by name, league or Nr.: the matches show in a list under the box (arrows and
 * Enter, or a click). The ones that can't be chosen show why.
 */
export function PlayerSearch({
  id,
  text,
  picked,
  players,
  reasonOf,
  invalid,
  describedBy,
  onText,
  onPick,
}: {
  id: string;
  text: string;
  /** The player chosen in the list (the list hides until the text changes). */
  picked: boolean;
  players: Player[];
  /** Why a player can't be chosen here, or null. */
  reasonOf: (player: Player) => string | null;
  invalid: boolean;
  describedBy: string;
  onText: (text: string) => void;
  onPick: (player: Player) => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const found = picked ? [] : searchPlayers(players, text).slice(0, MAX_SUGGESTIONS);
  const shown = open && found.length > 0;
  const listId = `${id}-options`;
  const optionId = (index: number) => `${id}-option-${String(index)}`;

  const choose = (player: Player) => {
    if (reasonOf(player) !== null) return;
    onPick(player);
    setOpen(false);
  };

  return (
    <div className="relative">
      <Input
        id={id}
        role="combobox"
        autoComplete="off"
        spellCheck={false}
        placeholder="Nombre, liga o Nr.: Ana, 12…"
        aria-autocomplete="list"
        aria-expanded={shown}
        aria-controls={listId}
        aria-activedescendant={shown ? optionId(active) : undefined}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        value={text}
        onFocus={() => {
          setOpen(true);
        }}
        onBlur={() => {
          setOpen(false);
        }}
        onChange={(event) => {
          onText(event.target.value);
          setOpen(true);
          setActive(0);
        }}
        onKeyDown={(event) => {
          if (!shown) return;
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setActive((index) => (index + 1) % found.length);
          } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActive((index) => (index - 1 + found.length) % found.length);
          } else if (event.key === 'Enter') {
            // Picks the highlighted player instead of sending the form.
            event.preventDefault();
            const player = found.at(active);
            if (player) choose(player);
          } else if (event.key === 'Escape') {
            // Closes the list, not the popup.
            event.preventDefault();
            setOpen(false);
          }
        }}
      />
      {shown && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Jugadores encontrados"
          className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border border-white/10 bg-neutral-900 py-1 shadow-xl shadow-black/40"
        >
          {found.map((player, index) => {
            const reason = reasonOf(player);
            return (
              <li
                key={player.id}
                id={optionId(index)}
                role="option"
                tabIndex={-1}
                aria-selected={index === active}
                aria-disabled={reason !== null}
                // Keeps the focus in the box (a blur would close the list before the click).
                onMouseDown={(event) => {
                  event.preventDefault();
                }}
                onMouseEnter={() => {
                  setActive(index);
                }}
                onClick={() => {
                  choose(player);
                }}
                // The keyboard is handled by the box (arrows and Enter, aria-activedescendant).
                onKeyDown={() => undefined}
                className={`flex items-center gap-2.5 px-3 py-2 text-sm ${
                  index === active ? 'bg-neutral-800' : ''
                } ${reason === null ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'}`}
              >
                <PlayerBib value={player.bib} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-neutral-100">{player.name}</span>
                  <span
                    className={`block truncate text-xs ${reason === null ? 'text-neutral-500' : 'text-amber-300'}`}
                  >
                    {reason ?? detailsOf(player)}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
