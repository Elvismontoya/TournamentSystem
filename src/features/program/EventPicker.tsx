import type { Division, PlayedModality } from '../../api/types.ts';
import { DIVISION_TONE } from '../../constants/colors.ts';
import { categoryAge } from '../participants/pairs.ts';
import type { ProgramEvent } from './events.ts';

const MODALITY_ORDER: PlayedModality[] = ['Individual', 'Dobles', 'Dobles mixtos', 'Equipos'];
const DIVISION_ORDER: Division[] = ['Masculino', 'Femenino', 'Mixto'];

/** A column of the table: a modality in a division ("Dobles · Femenino"). */
interface Column {
  modality: PlayedModality;
  division: Division;
}

const columnKey = ({ modality, division }: Column) => `${modality}|${division}`;

/** "Individual", "Dobles"… over "Masc.", "Fem." (mixed doubles: just "Mixtos"). */
function columnTitle({ modality, division }: Column): [string, string] {
  if (modality === 'Dobles mixtos') return ['Mixtos', ''];
  const branch = division === 'Masculino' ? 'Masc.' : division === 'Femenino' ? 'Fem.' : 'Mixto';
  return [modality, branch];
}

/**
 * The competition of a program cell, in one click: a row per category and a column per
 * modality and division (Individual M/F, Dobles M/F, Mixtos), each button with its code and
 * color. Only the competitions that can be programmed have a button.
 */
export function EventPicker({
  events,
  value,
  onChange,
}: {
  /** The competitions that can be programmed. */
  events: ProgramEvent[];
  /** Key of the one chosen. */
  value: string;
  onChange: (key: string) => void;
}) {
  const columns = [
    ...new Map(
      events.map((event): [string, Column] => [
        columnKey(event),
        { modality: event.modality, division: event.division },
      ]),
    ).values(),
  ].toSorted(
    (a, b) =>
      MODALITY_ORDER.indexOf(a.modality) - MODALITY_ORDER.indexOf(b.modality) ||
      DIVISION_ORDER.indexOf(a.division) - DIVISION_ORDER.indexOf(b.division),
  );
  const categories = [...new Set(events.map((event) => event.category))].toSorted(
    (a, b) => categoryAge(a) - categoryAge(b),
  );
  const eventAt = (category: string, column: Column) =>
    events.find((event) => event.category === category && columnKey(event) === columnKey(column));
  const chosen = events.find((event) => event.key === value);

  return (
    <div className="flex flex-col gap-2">
      <div
        role="radiogroup"
        aria-label="Categoría"
        className="grid items-center gap-1.5 overflow-x-auto"
        style={{
          gridTemplateColumns: `auto repeat(${String(columns.length)}, minmax(3.75rem, 1fr))`,
        }}
      >
        <span />
        {columns.map((column) => {
          const [modality, branch] = columnTitle(column);
          return (
            <span
              key={columnKey(column)}
              className="text-center text-[10px] leading-tight font-semibold tracking-wider text-neutral-400 uppercase"
            >
              {modality}
              {branch && (
                <span className={`block ${DIVISION_TONE[column.division].text}`}>{branch}</span>
              )}
            </span>
          );
        })}
        {categories.map((category) => (
          <div key={category} className="contents">
            <span className="pr-2 text-xs font-medium whitespace-nowrap text-neutral-300">
              {category}
            </span>
            {columns.map((column) => {
              const event = eventAt(category, column);
              if (!event) {
                return (
                  <span
                    key={columnKey(column)}
                    className="text-center text-xs text-neutral-700"
                    aria-hidden="true"
                  >
                    —
                  </span>
                );
              }
              const selected = event.key === value;
              return (
                <button
                  key={columnKey(column)}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={`${event.code} · ${event.key}`}
                  title={event.key}
                  onClick={() => {
                    onChange(event.key);
                  }}
                  style={{ backgroundColor: event.color }}
                  className={`h-9 rounded-lg px-1.5 font-display text-xs font-bold whitespace-nowrap text-neutral-950 transition ${
                    selected
                      ? 'ring-2 ring-white ring-offset-2 ring-offset-neutral-900'
                      : 'opacity-60 hover:opacity-100'
                  }`}
                >
                  {event.code}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {chosen && (
        <p className="text-xs text-neutral-400">
          Elegida: <span className="font-semibold text-neutral-200">{chosen.code}</span> ·{' '}
          {chosen.key}
        </p>
      )}
    </div>
  );
}
