import {
  Check,
  Info,
  Lock,
  Mars,
  Shield,
  User,
  Users,
  Venus,
  VenusAndMars,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import {
  GROUP_ROUNDS_FORMAT,
  TEAM_MODALITY,
  TEAM_SYSTEM_NAME,
  type Division,
  type Scoring,
  type TeamSystem,
} from '../../api/types.ts';
import { Field, Input, RequiredMark, Select } from '../../components/ui/form.tsx';
import {
  CATEGORIES,
  DIVISIONS,
  FORMATS,
  MODALITIES,
  SPORTS,
  type CatalogItem,
} from '../../constants/catalog.ts';
import { sportPhoto } from '../../components/ui/photos.ts';
import { DEFAULT_TONE, PILL_TONES } from '../../constants/colors.ts';
import { FormatDiagram } from './FormatDiagram.tsx';
import {
  MAX_TABLES,
  type FormLimits,
  type SetValue,
  type SettingsFormValues,
} from './settingsFormValues.ts';
import { BEST_OF_VALUES, bestOfLabel, tiebreakersFor } from './settingsText.ts';

// Fields of the tournament's settings form, shared by the creation wizard (step 1: general,
// step 2: format and rules) and Configuración (same fields, plus locks once there are
// results). Values and checks are in settingsFormValues.ts.
interface SectionProps {
  /** Prefix for the ids, so two forms on one page don't clash. */
  idPrefix: string;
  values: SettingsFormValues;
  set: SetValue;
  limits: FormLimits;
}

/** value + onChange for a text input bound to `key`. */
function textProps(
  values: SettingsFormValues,
  set: SetValue,
  key: {
    [K in keyof SettingsFormValues]: SettingsFormValues[K] extends string ? K : never;
  }[keyof SettingsFormValues],
) {
  return {
    value: values[key],
    onChange: (event: { target: { value: string } }) => {
      set(key, event.target.value);
    },
  };
}

const availableNames = (items: CatalogItem[]) =>
  items.filter((item) => item.available).map((item) => item.name);

/** The icon of each modality and branch on its pill. */
const PILL_ICONS: Partial<Record<string, LucideIcon>> = {
  Individual: User,
  Dobles: Users,
  'Dobles mixtos': VenusAndMars,
  Equipos: Shield,
  Masculino: Mars,
  Femenino: Venus,
  Mixto: VenusAndMars,
};

/** What each format is, under its drawing. */
const FORMAT_TEXT: Partial<Record<string, string>> = {
  'Grupos + eliminación': 'Grupos y después llaves.',
  [GROUP_ROUNDS_FORMAT]: 'Rondas de grupos hasta un grupo final.',
  'Eliminación directa': 'Llave desde el primer partido.',
  'Todos contra todos': 'Una sola liga.',
};

/**
 * One choice among cards (sport, format): each with a picture on top and its name, the chosen
 * one outlined with a check. Items not available yet are greyed out with «Próximamente»;
 * `disabled` locks the whole choice (copied from another tournament, a format already drawn).
 * Native radios underneath: arrows move between the cards.
 */
function ChoiceCards({
  legend,
  name,
  items,
  value,
  onChange,
  disabled = false,
  hint,
  picture,
  text,
}: {
  legend: string;
  /** The radios' group name (unique on the page). */
  name: string;
  items: CatalogItem[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  hint?: string;
  picture: (item: CatalogItem, state: { checked: boolean; locked: boolean }) => ReactNode;
  /** A short line under the name. */
  text?: (item: CatalogItem) => string | undefined;
}) {
  return (
    <fieldset>
      <legend className="font-display text-sm font-medium text-neutral-300">
        {legend}
        <RequiredMark />
      </legend>
      <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {items.map((item) => {
          const checked = value === item.name;
          const locked = !item.available || (disabled && !checked);
          const line = text?.(item);
          return (
            <label
              key={item.id}
              className={`group relative flex flex-col overflow-hidden rounded-2xl border transition has-focus-visible:ring-2 has-focus-visible:ring-primary-400 ${
                checked
                  ? 'border-primary-400 bg-primary-500/10 ring-2 ring-primary-500/25'
                  : locked
                    ? 'border-white/5 bg-neutral-950/20'
                    : 'border-white/10 bg-neutral-950/30 hover:border-white/30'
              } ${locked || disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <input
                type="radio"
                name={name}
                value={item.name}
                checked={checked}
                disabled={disabled || !item.available}
                onChange={() => {
                  onChange(item.name);
                }}
                className="sr-only"
              />
              <span className="relative block">
                {picture(item, { checked, locked })}
                {!item.available && (
                  <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-neutral-950/80 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-neutral-300 uppercase backdrop-blur-sm">
                    <Lock className="size-2.5" aria-hidden="true" />
                    Próximamente
                  </span>
                )}
              </span>
              <span className="flex flex-col gap-0.5 px-3 py-2.5">
                <span
                  className={`text-sm font-medium ${locked ? 'text-neutral-500' : 'text-white'}`}
                >
                  {item.name}
                </span>
                {line && (
                  <span className={`text-xs ${locked ? 'text-neutral-600' : 'text-neutral-400'}`}>
                    {line}
                  </span>
                )}
              </span>
              {checked && (
                <span className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-primary-500 text-white shadow-md shadow-primary-500/40">
                  <Check className="size-3.5" aria-hidden="true" />
                </span>
              )}
            </label>
          );
        })}
      </div>
      {hint && <p className="mt-1.5 text-xs text-neutral-500">{hint}</p>}
    </fieldset>
  );
}

/** A sport's card picture: its photo (grey while it can't be chosen). */
function sportPicture(item: CatalogItem, { locked }: { checked: boolean; locked: boolean }) {
  return (
    <span className="relative block h-20 overflow-hidden">
      <img
        src={sportPhoto(item.name)}
        alt=""
        loading="lazy"
        className={`size-full object-cover transition duration-500 ease-out group-hover:scale-105 motion-reduce:transform-none ${
          locked ? 'opacity-40 grayscale' : ''
        }`}
      />
      <span
        aria-hidden="true"
        className="absolute inset-0 bg-linear-to-t from-neutral-900/80 to-transparent"
      />
    </span>
  );
}

/** A format's card picture: its drawing, blue when chosen. */
function formatPicture(
  item: CatalogItem,
  { checked, locked }: { checked: boolean; locked: boolean },
) {
  return (
    <span
      className={`grid h-20 place-items-center border-b border-white/5 px-4 transition-colors ${
        checked ? 'text-primary-300' : locked ? 'text-neutral-700' : 'text-neutral-400'
      }`}
    >
      <FormatDiagram format={item.name} className="h-14 w-full" />
    </span>
  );
}

/**
 * Multi-select as pills, each in its colour (constants/colors.ts): an icon for modalities and
 * branches, a dot for categories. Items not available yet are shown locked.
 */
function CheckboxGroup({
  legend,
  items,
  selected,
  onChange,
  hint,
  allowAll = true,
}: {
  legend: string;
  items: CatalogItem[];
  selected: string[];
  onChange: (selected: string[]) => void;
  hint?: string;
  /** Offer "Marcar todas" (when more than two can be chosen). */
  allowAll?: boolean;
}) {
  // Keep the catalog order whatever the click order.
  const toggle = (name: string, checked: boolean) => {
    const next = new Set(selected);
    if (checked) next.add(name);
    else next.delete(name);
    onChange(items.map((item) => item.name).filter((candidate) => next.has(candidate)));
  };
  const allAvailable = availableNames(items);
  const everyChosen = allAvailable.every((name) => selected.includes(name));

  return (
    <fieldset>
      <div className="flex items-center justify-between gap-3">
        <legend className="font-display text-sm font-medium text-neutral-300">
          {legend}
          <RequiredMark />
        </legend>
        {allowAll && allAvailable.length > 2 && (
          <button
            type="button"
            onClick={() => {
              onChange(everyChosen ? [] : allAvailable);
            }}
            className="text-xs font-medium text-primary-300 hover:text-primary-200"
          >
            {everyChosen ? 'Quitar todas' : 'Marcar todas'}
          </button>
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {items.map((item) => {
          const checked = selected.includes(item.name);
          const Icon = PILL_ICONS[item.name];
          const tone = PILL_TONES[item.name] ?? DEFAULT_TONE;
          return (
            <label
              key={item.id}
              title={item.available ? undefined : 'Próximamente'}
              className={`inline-flex items-center gap-2 rounded-full border py-2 pr-4 pl-3 text-sm transition-colors has-focus-visible:ring-2 has-focus-visible:ring-primary-400 ${
                !item.available
                  ? 'cursor-not-allowed border-white/10 text-neutral-600'
                  : checked
                    ? `cursor-pointer text-white shadow-sm ${tone.chosen}`
                    : 'cursor-pointer border-white/15 text-neutral-300 hover:border-white/30'
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                disabled={!item.available}
                onChange={(event) => {
                  toggle(item.name, event.target.checked);
                }}
                className="sr-only"
              />
              {Icon ? (
                <Icon
                  className={`size-4 ${item.available ? tone.text : 'text-neutral-600'}`}
                  aria-hidden="true"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className={`grid size-4 place-items-center rounded-full border transition-colors ${
                    checked ? `${tone.dot} text-white` : tone.ring
                  }`}
                >
                  {checked && <Check className="size-3" />}
                </span>
              )}
              {item.name}
              {Icon && checked && <Check className={`size-3.5 ${tone.text}`} aria-hidden="true" />}
              {!item.available && <Lock className="size-3" aria-label="Próximamente" />}
            </label>
          );
        })}
      </div>
      {hint && <p className="mt-1.5 text-xs text-neutral-500">{hint}</p>}
    </fieldset>
  );
}

/**
 * Step 1 / Configuración "General": name, sport, format, modalities, categories, dates, place.
 * With `copiedFrom`, sport and format come from that tournament (read-only here).
 * `formatLocked`: Individual already has a draw, so the format can't change.
 */
export function GeneralFields({
  idPrefix,
  values,
  set,
  copiedFrom,
  formatLocked = false,
}: Omit<SectionProps, 'limits'> & { copiedFrom?: string; formatLocked?: boolean }) {
  const id = (name: string) => `${idPrefix}-${name}`;
  const copiedHint = copiedFrom ? `Copiado de «${copiedFrom}».` : undefined;
  const formatHint =
    copiedHint ??
    (formatLocked
      ? 'El individual ya tiene sorteo: el formato no se puede cambiar.'
      : values.format === GROUP_ROUNDS_FORMAT
        ? 'Individual: rondas de grupos (pasan el 1.º y el 2.º) hasta un grupo final. Dobles, mixtos y equipos se juegan como siempre.'
        : undefined);
  return (
    <div className="flex flex-col gap-5">
      <Field id={id('name')} label="Nombre del torneo" required>
        <Input
          id={id('name')}
          type="text"
          maxLength={100}
          placeholder="Open Nacional de Tenis de Mesa 2026"
          {...textProps(values, set, 'name')}
        />
      </Field>
      <ChoiceCards
        legend="Deporte"
        name={id('sport')}
        items={SPORTS}
        value={values.sport}
        onChange={(sport) => {
          set('sport', sport);
        }}
        disabled={copiedFrom !== undefined}
        hint={copiedHint}
        picture={sportPicture}
      />
      <ChoiceCards
        legend="Formato"
        name={id('format')}
        items={FORMATS}
        value={values.format}
        onChange={(format) => {
          set('format', format);
        }}
        disabled={copiedFrom !== undefined || formatLocked}
        hint={formatHint}
        picture={formatPicture}
        text={(item) => FORMAT_TEXT[item.name]}
      />
      <CheckboxGroup
        legend="Modalidad"
        items={MODALITIES}
        selected={values.modalities}
        onChange={(selected) => {
          set('modalities', selected);
        }}
        hint="Dobles y dobles mixtos se juegan por llave directa (sin grupos); equipos, por grupos y llaves, encuentro por encuentro."
      />
      <CheckboxGroup
        legend="Categorías"
        items={CATEGORIES}
        selected={values.categories}
        onChange={(selected) => {
          set('categories', selected);
        }}
        hint="Marca todas las que juega el torneo: cada una juega aparte."
      />
      <CheckboxGroup
        legend="Rama"
        items={DIVISIONS.map((division) => ({
          id: division.value,
          name: division.value,
          available: true,
        }))}
        selected={values.divisions}
        allowAll={false}
        onChange={(selected) => {
          // Mixto goes alone: choosing it clears the others, and the others clear it.
          const added = selected.find((name) => !values.divisions.includes(name as Division));
          const next = (
            added === 'Mixto' ? ['Mixto'] : selected.filter((name) => name !== 'Mixto')
          ) as Division[];
          set('divisions', next);
        }}
        hint="Masculino y femenino juegan aparte; en mixto juegan hombres y mujeres juntos."
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id={id('start')} label="Fecha de inicio" required>
          <Input id={id('start')} type="date" {...textProps(values, set, 'startDate')} />
        </Field>
        <Field id={id('end')} label="Fecha de fin">
          <Input
            id={id('end')}
            type="date"
            min={values.startDate || undefined}
            {...textProps(values, set, 'endDate')}
          />
        </Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id={id('location')} label="Lugar">
          <Input
            id={id('location')}
            type="text"
            maxLength={100}
            placeholder="Coliseo Central"
            {...textProps(values, set, 'location')}
          />
        </Field>
        <Field
          id={id('tables')}
          label="Cantidad de mesas"
          required
          hint="Mesas disponibles para jugar a la vez."
        >
          <Input
            id={id('tables')}
            type="number"
            min={1}
            max={MAX_TABLES}
            placeholder="8"
            aria-describedby={`${id('tables')}-hint`}
            {...textProps(values, set, 'tables')}
          />
        </Field>
      </div>
    </div>
  );
}

/** Small title inside a step or card. */
export function FormSubheading({ children }: { children: ReactNode }) {
  return (
    <h4 className="font-display text-xs font-semibold tracking-wider text-neutral-400 uppercase">
      {children}
    </h4>
  );
}

/** Format: group size, qualifiers, seeds and the match for 3rd place (no limit of places). */
export function FormatFields({ idPrefix, values, set, limits }: SectionProps) {
  const id = (name: string) => `${idPrefix}-${name}`;
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          id={id('group-size')}
          label="Participantes por grupo"
          required
          hint={`De ${String(limits.minGroupSize)} a ${String(limits.maxGroupSize)}; tamaño sugerido al sortear.`}
        >
          <Input
            id={id('group-size')}
            type="number"
            min={limits.minGroupSize}
            max={limits.maxGroupSize}
            aria-describedby={`${id('group-size')}-hint`}
            {...textProps(values, set, 'defaultGroupSize')}
          />
        </Field>
        <Field
          id={id('qualifiers')}
          label="Clasifican por grupo"
          required
          hint={
            limits.knockoutRulesLocked ? 'Las llaves ya tienen resultados.' : 'Pasan a las llaves.'
          }
        >
          <Select
            id={id('qualifiers')}
            options={['1 (el 1.º)', '2 (1.º y 2.º)']}
            value={values.qualifiersPerGroup === 1 ? '1 (el 1.º)' : '2 (1.º y 2.º)'}
            disabled={limits.knockoutRulesLocked}
            onChange={(event) => {
              set('qualifiersPerGroup', event.target.value.startsWith('1') ? 1 : 2);
            }}
          />
        </Field>
      </div>
      <label className="flex items-center gap-3 text-sm text-neutral-300">
        <input
          type="checkbox"
          checked={values.seeded}
          onChange={(event) => {
            set('seeded', event.target.checked);
          }}
          className="size-4 accent-primary-500"
        />
        Usar el ranking para ubicar cabezas de serie en el sorteo
      </label>
      <div className="flex flex-col gap-1">
        <label className="flex items-center gap-3 text-sm text-neutral-300">
          <input
            type="checkbox"
            checked={values.thirdPlaceMatch}
            disabled={limits.thirdPlaceLocked}
            onChange={(event) => {
              set('thirdPlaceMatch', event.target.checked);
            }}
            className="size-4 accent-primary-500"
          />
          Jugar partido por el 3.er puesto
        </label>
        <p className="pl-7 text-xs text-neutral-500">
          {limits.thirdPlaceLocked
            ? 'Ya tiene resultados: bórralos en Partidos › Llaves para poder quitarlo.'
            : 'Lo juegan los perdedores de semifinal. Si no se juega, los dos comparten el 3.er puesto.'}
        </p>
      </div>
      {values.modalities.includes(TEAM_MODALITY) && (
        <TeamSystemField idPrefix={idPrefix} values={values} set={set} limits={limits} />
      )}
    </div>
  );
}

const TEAM_SYSTEM_TEXT: Record<TeamSystem, string> = {
  olimpico:
    'Equipos de 3 o 4 jugadores; en cada encuentro juegan 3 (A, B, C contra X, Y, Z): cuatro individuales y un dobles.',
  'olimpico-modificado':
    'Equipos de 3 o 4 jugadores; en cada encuentro juegan 3: primero el dobles y luego cuatro individuales.',
  corbillon:
    'Equipos de 2 a 4 jugadoras o jugadores; en cada encuentro juegan 2 (A, B contra X, Y): cuatro individuales y un dobles.',
};

/** Equipos: how every encounter between two teams is played (one system for the tournament). */
function TeamSystemField({ idPrefix, values, set, limits }: SectionProps) {
  const id = (name: string) => `${idPrefix}-${name}`;
  const locked = limits.teamSystemLocked;
  return (
    <fieldset>
      <legend className="font-display text-sm font-medium text-neutral-300">
        Sistema de equipos
        <RequiredMark />
      </legend>
      <div className="mt-2 grid gap-3 sm:grid-cols-3">
        {(Object.keys(TEAM_SYSTEM_TEXT) as TeamSystem[]).map((system) => {
          const checked = values.teamSystem === system;
          return (
            <label
              key={system}
              className={`flex gap-3 rounded-xl border p-3 text-sm transition-colors ${
                checked ? 'border-primary-500/60 bg-primary-500/10' : 'border-neutral-700'
              } ${locked ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:border-neutral-500'}`}
            >
              <input
                type="radio"
                name={id('team-system')}
                checked={checked}
                disabled={locked}
                aria-label={TEAM_SYSTEM_NAME[system]}
                aria-describedby={id(`team-system-${system}`)}
                onChange={() => {
                  set('teamSystem', system);
                }}
                className="mt-0.5 size-4 accent-primary-500"
              />
              <span>
                <span className="block font-medium text-white">{TEAM_SYSTEM_NAME[system]}</span>
                <span id={id(`team-system-${system}`)} className="text-xs text-neutral-400">
                  {TEAM_SYSTEM_TEXT[system]}
                </span>
              </span>
            </label>
          );
        })}
      </div>
      <p className="mt-1.5 text-xs text-neutral-500">
        {locked
          ? 'Ya hay grupos de equipos sorteados: el sistema no se puede cambiar.'
          : 'Uno para todo el torneo. Gana el encuentro el equipo que llega primero a 3 partidos.'}
      </p>
    </fieldset>
  );
}

const BEST_OF_OPTIONS = BEST_OF_VALUES.map(bestOfLabel);
const bestOfValue = (label: string) => BEST_OF_VALUES[BEST_OF_OPTIONS.indexOf(label)] ?? 5;

const SCORING_OPTIONS: { value: Scoring; title: string; text: string }[] = [
  {
    value: 'points',
    title: 'Por puntos',
    text: 'Se cargan los puntos de cada set (11-8, 9-11…). Desempata también por cociente de puntos.',
  },
  {
    value: 'sets',
    title: 'Por sets',
    text: 'Se carga solo el marcador final en sets (3-1), sin los puntos.',
  },
];

/**
 * Match rules: how results are entered and best of N sets. Points per set (11) and the
 * margin (2) are shown but fixed: they come from the tournament (11 and 2 when created).
 */
export function MatchRulesFields({ idPrefix, values, set, limits }: SectionProps) {
  const id = (name: string) => `${idPrefix}-${name}`;
  const locked = limits.rulesLocked;
  return (
    <div className="flex flex-col gap-5">
      {locked && (
        <p className="flex items-start gap-2 rounded-lg border border-tertiary-500/40 bg-tertiary-500/10 px-3 py-2 text-sm text-tertiary-200">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Ya hay resultados cargados: la forma de cargar resultados y los sets de la fase de grupos
          no se pueden cambiar.
        </p>
      )}
      <fieldset>
        <legend className="font-display text-sm font-medium text-neutral-300">
          Resultados de cada partido
          <RequiredMark />
        </legend>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {SCORING_OPTIONS.map((option) => {
            const checked = values.scoring === option.value;
            return (
              <label
                key={option.value}
                className={`flex gap-3 rounded-xl border p-3 text-sm transition-colors ${
                  checked ? 'border-primary-500/60 bg-primary-500/10' : 'border-neutral-700'
                } ${locked ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:border-neutral-500'}`}
              >
                <input
                  type="radio"
                  name={id('scoring')}
                  checked={checked}
                  disabled={locked}
                  aria-label={option.title}
                  aria-describedby={id(`scoring-${option.value}`)}
                  onChange={() => {
                    set('scoring', option.value);
                  }}
                  className="mt-0.5 size-4 accent-primary-500"
                />
                <span>
                  <span className="block font-medium text-white">{option.title}</span>
                  <span id={id(`scoring-${option.value}`)} className="text-xs text-neutral-400">
                    {option.text}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id={id('best-of-groups')} label="Sets en la fase de grupos" required>
          <Select
            id={id('best-of-groups')}
            options={BEST_OF_OPTIONS}
            value={bestOfLabel(values.setsPerMatch)}
            disabled={locked}
            onChange={(event) => {
              set('setsPerMatch', bestOfValue(event.target.value));
            }}
          />
        </Field>
        <Field id={id('best-of-ko')} label="Sets en las llaves" required>
          <Select
            id={id('best-of-ko')}
            options={BEST_OF_OPTIONS}
            value={bestOfLabel(values.knockoutSetsPerMatch)}
            disabled={limits.knockoutRulesLocked}
            onChange={(event) => {
              set('knockoutSetsPerMatch', bestOfValue(event.target.value));
            }}
          />
        </Field>
      </div>
    </div>
  );
}

/** Group table points per result. */
export function GroupScoringFields({ idPrefix, values, set }: Omit<SectionProps, 'limits'>) {
  const id = (name: string) => `${idPrefix}-${name}`;
  return (
    <div className="grid gap-5 sm:grid-cols-3">
      <Field id={id('win')} label="Victoria" required>
        <Input id={id('win')} type="number" min={0} {...textProps(values, set, 'pointsWin')} />
      </Field>
      <Field id={id('loss')} label="Derrota" required>
        <Input id={id('loss')} type="number" min={0} {...textProps(values, set, 'pointsLoss')} />
      </Field>
      <Field id={id('walkover')} label="No presentado (W.O.)" required>
        <Input
          id={id('walkover')}
          type="number"
          min={0}
          {...textProps(values, set, 'pointsWalkover')}
        />
      </Field>
    </div>
  );
}

/** Tie-break order; the point ratio only appears when set points are entered. */
export function TiebreakList({ scoring }: { scoring: Scoring }) {
  return (
    <div className="flex flex-col gap-2">
      <ol className="flex flex-col gap-2">
        {tiebreakersFor(scoring).map((criterion, index) => (
          <li
            key={criterion}
            className="flex items-center gap-3 rounded-lg border border-white/10 bg-neutral-850 px-3 py-2.5 text-sm"
          >
            <span className="w-5 font-display text-neutral-500">{index + 1}.</span>
            <span className="text-neutral-100">{criterion}</span>
          </li>
        ))}
      </ol>
      {scoring === 'sets' && (
        <p className="flex items-start gap-2 text-xs text-neutral-500">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          Sin puntos por set no hay cociente de puntos: tras los sets, se sortea.
        </p>
      )}
    </div>
  );
}
