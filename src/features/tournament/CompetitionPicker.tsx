import { Check, ChevronDown, Lock } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Division } from '../../api/types.ts';
import { DivisionMark } from '../../components/ui/DivisionMark.tsx';
import { MODALITIES } from '../../constants/catalog.ts';
import { DIVISION_TONE } from '../../constants/colors.ts';
import type { Tournament } from './useTournament.ts';

// Compact picker for the competition shown in every section: the modality (Individual,
// Dobles, Dobles mixtos) and one menu per division of it (Masculino, Femenino, Mixto) with
// its categories.

const DIVISION_ORDER: Division[] = ['Masculino', 'Femenino', 'Mixto'];

/** About how wide a menu opens (min-w-52 and its counts), to know if it fits to the right. */
const MENU_WIDTH = 240;

/** Players (pairs, in doubles) of these competitions. */
const sumRegistered = (competitions: { registered: number }[]) =>
  competitions.reduce((total, competition) => total + competition.registered, 0);

/** The competitions of a modality that have anyone: players, pairs or teams registered. */
function peopledOf(
  competitions: Tournament['competitions'],
  modality: string,
): Tournament['competitions'] {
  return competitions.filter(
    (competition) => competition.modality === modality && competition.registered > 0,
  );
}

/** A button that opens a small menu below it; closes on Escape, a click outside or a choice. */
function Menu({
  label,
  active,
  activeTone = 'border-primary-400 bg-primary-500/15',
  children,
}: {
  label: ReactNode;
  /** Highlighted: it holds the competition shown. */
  active: boolean;
  /** Its border and background while active (a division: its colour). */
  activeTone?: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // Opens toward the left when there isn't room to the right (a button near the edge).
  const [toLeft, setToLeft] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={container} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          const box = trigger.current?.getBoundingClientRect();
          if (!open && box) {
            setToLeft(box.left + MENU_WIDTH > document.documentElement.clientWidth - 8);
          }
          setOpen(!open);
        }}
        className={`flex h-9 items-center gap-1.5 rounded-xl border px-3 font-display text-sm font-medium transition-colors ${
          active
            ? `${activeTone} text-white`
            : 'border-white/10 bg-neutral-900 text-neutral-300 hover:border-primary-400/60 hover:text-white'
        }`}
      >
        {label}
        <ChevronDown
          className={`size-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      {/* Always here, hidden when closed: it grows from the button and goes back into it. */}
      <div
        role="menu"
        data-closed={open ? undefined : ''}
        className={`popover-surface absolute z-20 mt-2 max-w-[calc(100vw-2rem)] min-w-52 overflow-hidden rounded-2xl border border-white/10 bg-neutral-900/95 p-1 shadow-[0_16px_40px_-8px_rgb(0_0_0/0.65)] backdrop-blur-xl ${
          toLeft ? 'right-0 origin-top-right' : 'left-0 origin-top-left'
        }`}
      >
        {children(() => {
          setOpen(false);
        })}
      </div>
    </div>
  );
}

/** One line of a menu: name, an optional count and a check on the chosen one. */
function MenuItem({
  label,
  count,
  selected,
  disabled,
  disabledText = 'Próximamente',
  onSelect,
}: {
  label: string;
  count?: number;
  selected: boolean;
  disabled?: boolean;
  /** Why it can't be chosen. */
  disabledText?: string;
  onSelect?: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onSelect}
      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-neutral-200 transition-colors hover:bg-neutral-800 disabled:cursor-not-allowed disabled:text-neutral-600 disabled:hover:bg-transparent"
    >
      <span className="grid size-4 shrink-0 place-items-center">
        {selected && <Check className="size-4 text-primary-300" aria-hidden="true" />}
        {disabled && <Lock className="size-3" aria-hidden="true" />}
      </span>
      <span className="flex-1">{label}</span>
      {count !== undefined && (
        <span className="rounded-md bg-white/[0.06] px-1.5 text-[11px] text-neutral-400 tabular-nums">
          {count}
        </span>
      )}
      {disabled && <span className="text-[11px] text-neutral-500">{disabledText}</span>}
    </button>
  );
}

/** Modality and division/category of the competition shown in every section. */
export function CompetitionPicker({ tournament }: { tournament: Tournament }) {
  const { competitions, view, selectCategory, data } = tournament;
  const shown = competitions.find((competition) => competition.name === view.category);
  const modality = shown?.modality ?? view.competition.modality;
  // The division menus are those of the modality shown, with only its categories that have
  // players (pairs, teams) — and the one shown, even empty. With nobody registered in the
  // modality yet, all of them (there is nothing else to choose from).
  const allOfModality = competitions.filter((competition) => competition.modality === modality);
  const peopled = peopledOf(competitions, modality);
  const ofModality =
    peopled.length > 0
      ? allOfModality.filter(
          (competition) => peopled.includes(competition) || competition.name === view.category,
        )
      : allOfModality;
  const divisions = DIVISION_ORDER.filter((division) =>
    ofModality.some((competition) => competition.division === division),
  );

  return (
    <div role="group" aria-label="Competencia" className="flex flex-wrap items-center gap-2">
      <Menu
        active={false}
        label={
          <>
            {/* On a phone the bar stays on screen: shorter, so it wraps less. */}
            <span className="hidden text-neutral-500 sm:inline">Modalidad:</span> {modality}
          </>
        }
      >
        {(close) =>
          MODALITIES.map((item) => {
            const offered = competitions.filter(
              (competition) => competition.modality === item.name,
            );
            const played = data.settings.modalities.includes(item.name);
            return (
              <MenuItem
                key={item.id}
                label={item.name}
                count={offered.length > 0 ? sumRegistered(offered) : undefined}
                selected={item.name === modality}
                disabled={offered.length === 0}
                disabledText={
                  !item.available
                    ? 'Próximamente'
                    : played
                      ? item.name === 'Individual'
                        ? 'Sin jugadores'
                        : 'Sin parejas'
                      : 'No se juega'
                }
                onSelect={() => {
                  // Among its categories with anyone (all of them if none has): the same
                  // category and division, else the same category, else the first one.
                  const peopledThere = peopledOf(competitions, item.name);
                  const pool = peopledThere.length > 0 ? peopledThere : offered;
                  const next =
                    pool.find(
                      (competition) =>
                        competition.category === shown?.category &&
                        competition.division === shown.division,
                    ) ??
                    pool.find((competition) => competition.category === shown?.category) ??
                    pool.at(0);
                  if (next) selectCategory(next.name);
                  close();
                }}
              />
            );
          })
        }
      </Menu>

      <span className="mx-1 hidden h-5 w-px bg-white/10 sm:block" aria-hidden="true" />

      {divisions.map((division) => {
        const inDivision = ofModality.filter((competition) => competition.division === division);
        // Category shown in this division, if the competition shown is in it.
        const activeCategory = shown?.division === division ? shown.category : null;
        const active = activeCategory !== null;
        return (
          <Menu
            key={division}
            active={active}
            activeTone={DIVISION_TONE[division].active}
            label={
              <>
                <DivisionMark division={division} />
                {division}
                {activeCategory !== null && (
                  <span className={`font-normal ${DIVISION_TONE[division].soft}`}>
                    · {activeCategory}
                  </span>
                )}
              </>
            }
          >
            {(close) =>
              inDivision.map((competition) => (
                <MenuItem
                  key={competition.name}
                  label={competition.category}
                  count={competition.registered}
                  selected={competition.name === view.category}
                  onSelect={() => {
                    selectCategory(competition.name);
                    close();
                  }}
                />
              ))
            }
          </Menu>
        );
      })}
    </div>
  );
}
