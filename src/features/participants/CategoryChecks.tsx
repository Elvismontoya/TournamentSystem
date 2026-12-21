import { Check } from 'lucide-react';
import { DEFAULT_TONE, PILL_TONES } from '../../constants/colors.ts';
import { olderCategories } from './pairs.ts';

interface CategoryChecksProps {
  id: string;
  /** The tournament's categories. */
  categories: string[];
  /** The player's own category ('' while not chosen). */
  own: string;
  /** The other categories chosen (only the ones still allowed are shown checked). */
  chosen: string[];
  onChange: (chosen: string[]) => void;
  /** Plays the own category too (false: only the older ones chosen). */
  ownPlayed: boolean;
  onOwnPlayedChange: (played: boolean) => void;
  disabled?: boolean;
}

/** One category as a pill with a round dot in its colour, as in Configuración. */
function CategoryPill({
  name,
  checked,
  own = false,
  fixed = false,
  disabled = false,
  onToggle,
}: {
  name: string;
  /** The player's own category: marked "(la suya)". */
  own?: boolean;
  checked: boolean;
  /** Can't be unchecked (the own category while no older one is chosen). */
  fixed?: boolean;
  disabled?: boolean;
  onToggle?: (checked: boolean) => void;
}) {
  const tone = PILL_TONES[name] ?? DEFAULT_TONE;
  const locked = fixed || disabled;
  return (
    <label
      className={`inline-flex items-center gap-2 rounded-xl border py-2 pr-3.5 pl-3 text-sm transition-colors has-focus-visible:ring-2 has-focus-visible:ring-primary-400 ${
        checked ? `text-white shadow-sm ${tone.chosen}` : 'border-white/15 text-neutral-300'
      } ${locked ? 'cursor-default' : 'cursor-pointer'} ${
        !checked && !locked ? 'hover:border-white/30' : ''
      }`}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={locked}
        onChange={(event) => onToggle?.(event.target.checked)}
        className="sr-only"
      />
      <span
        aria-hidden="true"
        className={`grid size-4 place-items-center rounded-full border transition-colors ${
          checked ? `${tone.dot} text-white` : tone.ring
        }`}
      >
        {checked && <Check className={`size-3 ${fixed ? '' : 'animate-check'}`} />}
      </span>
      {name}
      {own && <span className="text-xs text-neutral-300/80">(la suya)</span>}
    </label>
  );
}

/**
 * The categories a player plays: their own and, checked, the older ones of the tournament
 * they also sign up for. With an older one checked, the own one can be unchecked (they only
 * play up). Younger ones aren't offered: nobody plays down.
 */
export function CategoryChecks({
  id,
  categories,
  own,
  chosen,
  onChange,
  ownPlayed,
  onOwnPlayedChange,
  disabled = false,
}: CategoryChecksProps) {
  const others = own === '' ? [] : olderCategories(categories, own);
  // With no older one checked, the own one is played (and can't be unchecked).
  const anyOther = others.some((category) => chosen.includes(category));
  return (
    <fieldset aria-describedby={`${id}-hint`}>
      <legend className="font-display text-sm font-medium text-neutral-300">
        Categorías que juega
      </legend>
      {own === '' ? (
        <p className="mt-2 text-sm text-neutral-500">Elige primero su categoría.</p>
      ) : (
        <div className="mt-2 flex flex-wrap gap-2">
          <CategoryPill
            name={own}
            own
            checked={ownPlayed || !anyOther}
            fixed={!anyOther}
            disabled={disabled}
            onToggle={onOwnPlayedChange}
          />
          {others.map((category) => (
            <CategoryPill
              key={category}
              name={category}
              checked={chosen.includes(category)}
              disabled={disabled}
              onToggle={(checked) => {
                onChange(
                  checked ? [...chosen, category] : chosen.filter((name) => name !== category),
                );
              }}
            />
          ))}
        </div>
      )}
      <p id={`${id}-hint`} className="mt-1.5 text-xs text-neutral-500">
        {own !== '' && others.length === 0
          ? 'El torneo no tiene categorías mayores a la suya.'
          : 'Puede jugar también categorías mayores a la suya (nunca una menor), o solo las mayores: desmarca la suya.'}
      </p>
    </fieldset>
  );
}
