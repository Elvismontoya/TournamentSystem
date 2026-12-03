import { LoaderCircle, Users } from 'lucide-react';
import { useId, useState, type SyntheticEvent } from 'react';
import { ApiError } from '../../api/client.ts';
import type { Pair, PairModality, Player } from '../../api/types.ts';
import { Modal } from '../../components/Modal.tsx';
import { useToast } from '../../components/toast/toastContext.ts';
import { Button } from '../../components/ui/Button.tsx';
import { Field, Input } from '../../components/ui/form.tsx';
import { PlayerBib } from '../../features/groupStage/PlayerBadges.tsx';
import {
  categoryAge,
  lowestPairCategory,
  pairCompetitionName,
} from '../../features/participants/pairs.ts';

interface PairFormModalProps {
  /** The pair being changed; absent to form a new one. */
  pair?: Pair;
  /** Modality of the competition shown (Dobles or Dobles mixtos). */
  modality: PairModality;
  /** The tournament's categories (to choose the pair's). */
  categories: string[];
  /** Category of the competition shown: a new pair's, unless a player is older. */
  defaultCategory: string;
  /** The pair is in a drawn bracket: it can change a player, not its category. */
  locked?: boolean;
  /** Every registered player (found by name or Nr.). */
  players: Player[];
  /** Every pair of the tournament (a player has one pair per modality). */
  pairs: Pair[];
  onClose: () => void;
  /** Saves on the server (the category only when chosen); rejects with ApiError. */
  onSave: (playerIds: [string, string], category: string | undefined) => Promise<void>;
}

/** Why two players can't play this modality together (as the server checks it), or null. */
function pairGenderProblem(modality: PairModality, a: Player, b: Player): string | null {
  const missing = [a, b].find((player) => player.gender === null);
  if (missing) return `Falta el género (F o M) de ${missing.name}.`;
  if (modality === 'Dobles mixtos') {
    return a.gender === b.gender ? 'En dobles mixtos juegan un hombre y una mujer.' : null;
  }
  return a.gender === b.gender
    ? null
    : 'En dobles juegan dos hombres o dos mujeres (un hombre y una mujer juegan dobles mixtos).';
}

/** The older of two categories. */
const older = (a: string, b: string) => (categoryAge(b) > categoryAge(a) ? b : a);

/** Lowercase without accents, so "mejia" finds "Mejía". */
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('es')
    .trim();

const isNumber = (text: string) => /^\d+$/.test(text.trim());

/** Players a search finds: by Nr. (digits) or by name or league (every word typed). */
function searchPlayers(players: Player[], text: string): Player[] {
  const query = fold(text);
  if (query === '') return [];
  if (isNumber(query)) {
    return players
      .filter((player) => String(player.bib).startsWith(query))
      .sort((a, b) => a.bib - b.bib);
  }
  const words = query.split(/\s+/);
  return players
    .filter((player) => {
      const searched = fold(`${player.name} ${player.delegationCode ?? ''} ${player.delegation}`);
      return words.every((word) => searched.includes(word));
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

/** "ANDES · F · Sub 15". */
const detailsOf = (player: Player) =>
  [player.delegationCode ?? player.delegation, player.gender, player.category]
    .filter(Boolean)
    .join(' · ');

const MAX_SUGGESTIONS = 8;

/**
 * Finds a player by name, league or Nr.: the matches show in a list under the box (arrows and
 * Enter, or a click). The ones that can't be chosen show why.
 */
function PlayerSearch({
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
        placeholder="Nombre, liga o Nr."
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

/**
 * Forms a pair by hand (its two players, found by name or Nr., and its category), or changes
 * one: a player and/or the category. The category is any of the tournament's, never younger
 * than the older player's own one (nobody plays down). The server checks everything again.
 */
export function PairFormModal({
  pair,
  modality,
  categories,
  defaultCategory,
  locked = false,
  players,
  pairs,
  onClose,
  onSave,
}: PairFormModalProps) {
  const toast = useToast();
  const idPrefix = useId();
  // What is typed in each box, and the player chosen from its list (null while typing).
  const [texts, setTexts] = useState<[string, string]>(
    pair ? [pair.members[0].name, pair.members[1].name] : ['', ''],
  );
  const [picked, setPicked] = useState<[string | null, string | null]>(
    pair ? [pair.members[0].id, pair.members[1].id] : [null, null],
  );
  // The category chosen in the list; null while not touched (it follows the players).
  const [chosenCategory, setChosenCategory] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** The player of a box: the one picked in its list, or the one with the Nr. typed. */
  const playerOf = (index: 0 | 1): Player | undefined => {
    const id = picked[index];
    if (id !== null) return players.find((player) => player.id === id);
    const text = texts[index].trim();
    return isNumber(text) ? players.find((player) => player.bib === Number(text)) : undefined;
  };
  const chosen = [playerOf(0), playerOf(1)] as const;
  /** The pair a player already has in this modality (other than the one being edited). */
  const otherPairOf = (player: Player) =>
    pairs.find(
      (candidate) =>
        candidate.id !== pair?.id &&
        candidate.modality === modality &&
        candidate.members.some((member) => member.id === player.id),
    );
  const pairedWith = (player: Player, other: Pair) =>
    other.members.find((member) => member.id !== player.id)?.name ?? 'otro jugador';

  /** Why a player can't go in a box (shown in its list), or null. */
  const reasonOf =
    (index: 0 | 1) =>
    (player: Player): string | null => {
      const partner = chosen[index === 0 ? 1 : 0];
      if (partner?.id === player.id) return 'Ya es el otro jugador de la pareja.';
      if (player.category === null) return 'No tiene categoría: elígela primero.';
      const other = otherPairOf(player);
      if (other) return `Ya juega ${modality.toLowerCase()} con ${pairedWith(player, other)}.`;
      if (player.gender === null) return 'Falta su género (F o M).';
      if (partner?.gender != null) {
        if (modality === 'Dobles mixtos' && partner.gender === player.gender) {
          return 'Mismo género: en mixtos juegan un hombre y una mujer.';
        }
        if (modality === 'Dobles' && partner.gender !== player.gender) {
          return 'Otro género: en dobles juegan dos hombres o dos mujeres.';
        }
      }
      return null;
    };

  const problemOf = (index: 0 | 1): string | undefined => {
    const text = texts[index].trim();
    if (text === '') return undefined;
    const player = chosen[index];
    if (!player) {
      if (isNumber(text)) return `No hay ningún jugador con el Nr. ${text}.`;
      return searchPlayers(players, text).length === 0
        ? `Nadie con «${text}» en la lista de inscritos.`
        : undefined;
    }
    if (player.category === null) return `${player.name} no tiene categoría: elígela primero.`;
    const other = otherPairOf(player);
    if (other) {
      return `${player.name} ya juega ${modality.toLowerCase()} con ${pairedWith(player, other)}.`;
    }
    return undefined;
  };
  const problems = [problemOf(0), problemOf(1)] as const;
  const [first, second] = chosen;
  const lowest = first && second ? lowestPairCategory(first, second) : null;
  // Untouched: the pair's own category (or the competition's), raised to the older player's.
  const base = pair?.category ?? defaultCategory;
  const category = chosenCategory ?? (lowest ? older(base, lowest) : base);
  /** What is wrong with the two players together, or null. */
  const togetherProblem = (): string | null => {
    if (!first || !second) return null;
    if (first.id === second.id) {
      return 'Son el mismo jugador: elige a dos jugadores distintos.';
    }
    const genders = pairGenderProblem(modality, first, second);
    if (genders) return genders;
    if (lowest && categoryAge(category) < categoryAge(lowest)) {
      const oldest = first.category === lowest ? first : second;
      return `${oldest.name} es ${lowest}: la pareja no puede jugar ${category} (nadie juega en una categoría menor que la suya).`;
    }
    if (locked && pair && category !== pair.category) {
      return `Con ese cambio la pareja tendría que jugar ${category}, pero ya está en la llave de ${pair.category}.`;
    }
    return null;
  };
  const together = togetherProblem();
  const ready = first && second && !problems[0] && !problems[1] && !together;
  const unchanged =
    pair !== undefined &&
    first?.id === pair.members[0].id &&
    second?.id === pair.members[1].id &&
    category === pair.category;
  const playsIn =
    first && second ? pairCompetitionName({ modality, category, members: [first, second] }) : null;

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    if (!first || !second || !ready) return;
    setSaving(true);
    setError(null);
    try {
      // A change sends the category only when chosen (otherwise the server keeps it).
      await onSave([first.id, second.id], pair && chosenCategory === null ? undefined : category);
      toast.success(
        pair ? 'Pareja actualizada' : 'Pareja armada',
        `${first.name} / ${second.name} · ${playsIn ?? modality}.`,
      );
      onClose();
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'Ocurrió un error inesperado.');
      setSaving(false);
    }
  };

  const categoryId = `${idPrefix}-category`;
  return (
    <Modal
      open
      onClose={() => {
        if (!saving) onClose();
      }}
      title={pair ? 'Editar pareja' : 'Armar pareja'}
      description={
        pair
          ? `${pairCompetitionName(pair)}. Cambia a un jugador (búscalo por nombre o Nr.) o la categoría.`
          : `${modality}. Busca a los dos jugadores por nombre, liga o Nr. y elige la categoría donde juegan.`
      }
    >
      <form
        onSubmit={(event) => {
          void submit(event);
        }}
        className="flex flex-col gap-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {([0, 1] as const).map((index) => {
            const id = `${idPrefix}-player-${String(index)}`;
            const player = chosen[index];
            const problem = problems[index];
            const typing = !player && texts[index].trim() !== '';
            return (
              <Field
                key={index}
                id={id}
                label={`Jugador ${String(index + 1)}`}
                required
                error={problem}
                hint={
                  player
                    ? `Nr. ${String(player.bib)} · ${player.name} · ${detailsOf(player)}`
                    : typing
                      ? 'Elige al jugador en la lista.'
                      : 'Escribe su nombre, su liga o su Nr.'
                }
              >
                <PlayerSearch
                  id={id}
                  text={texts[index]}
                  picked={picked[index] !== null}
                  players={players}
                  reasonOf={reasonOf(index)}
                  invalid={problem !== undefined}
                  describedBy={problem ? `${id}-error` : `${id}-hint`}
                  onText={(text) => {
                    setTexts((current) => (index === 0 ? [text, current[1]] : [current[0], text]));
                    setPicked((current) => (index === 0 ? [null, current[1]] : [current[0], null]));
                    setError(null);
                  }}
                  onPick={(found) => {
                    setTexts((current) =>
                      index === 0 ? [found.name, current[1]] : [current[0], found.name],
                    );
                    setPicked((current) =>
                      index === 0 ? [found.id, current[1]] : [current[0], found.id],
                    );
                    setError(null);
                  }}
                />
              </Field>
            );
          })}
        </div>

        <Field
          id={categoryId}
          label="Categoría de la pareja"
          required
          hint={
            locked
              ? 'Ya está en la llave sorteada: no cambia de categoría (borra el sorteo para moverla).'
              : 'La suya o una mayor: nadie juega en una categoría menor que la propia.'
          }
        >
          <select
            id={categoryId}
            value={category}
            disabled={locked}
            aria-describedby={`${categoryId}-hint`}
            onChange={(event) => {
              setChosenCategory(event.target.value);
              setError(null);
            }}
            className="mt-1.5 h-11 w-full rounded-lg border border-white/10 bg-neutral-900 px-3 text-sm text-neutral-100 focus:border-primary-500 focus:outline-none disabled:opacity-50"
          >
            {categories.map((name) => (
              <option
                key={name}
                value={name}
                disabled={lowest !== null && categoryAge(name) < categoryAge(lowest)}
              >
                {name}
              </option>
            ))}
          </select>
        </Field>

        {playsIn && !together && (
          <p className="text-sm text-neutral-300">
            Juega en <span className="font-medium text-white">{playsIn}</span>.
          </p>
        )}

        {(together ?? error) && (
          <p
            role="alert"
            className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
          >
            {together ?? error}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outlined" disabled={saving} onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={!ready || unchanged || saving}>
            {saving ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Users className="size-4" aria-hidden="true" />
            )}
            {pair ? 'Guardar' : 'Armar pareja'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
