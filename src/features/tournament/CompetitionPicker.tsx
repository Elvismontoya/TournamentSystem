import { Check, ChevronDown, Lock } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { categoriesOf, type Division, type Player, type PlayedModality } from '../../api/types.ts';
import { DivisionMark } from '../../components/ui/DivisionMark.tsx';
import { MODALITIES } from '../../constants/catalog.ts';
import { DIVISION_TONE } from '../../constants/colors.ts';
import type { Tournament } from './useTournament.ts';

// Compact picker for the competition shown in every section: the modality (Individual,
// Dobles, Dobles mixtos) and one menu per division of it (Masculino, Femenino, Mixto) with
// its categories.

const DIVISION_ORDER: Division[] = ['Masculino', 'Femenino', 'Mixto'];

/** Players (pairs, in doubles) of these competitions. */
const sumRegistered = (competitions: { registered: number }[]) =>
  competitions.reduce((total, competition) => total + competition.registered, 0);

/** Does the player sign up for that modality (doubles, mixed and teams: with a code)? */
function playsModality(player: Player, modality: PlayedModality): boolean {
  const { modalities } = player;
  if (modality === 'Individual') return modalities.individual;
  if (modality === 'Dobles') return modalities.doubles !== null;
  if (modality === 'Dobles mixtos') return modalities.mixed !== null;
  return modalities.team !== null;
}

/**
 * Has the competition anyone: players, pairs or teams registered, or (doubles and teams) players
 * signed up for it whose pairs or teams aren't formed yet. A player already in a pair (team) of
 * the modality plays it there: their other categories (individual ones) don't count. A player
 * whose team isn't formed yet counts only in their own category, not the ones they play up in.
 */
function hasPlayers(
  competition: {
    modality: PlayedModality;
    category: string;
    division: Division;
    registered: number;
  },
  players: Player[],
  /** Ids of the players already in a pair or team of the competition's modality. */
  grouped: Set<string>,
): boolean {
  if (competition.registered > 0) return true;
  const gender =
    competition.division === 'Masculino' ? 'M' : competition.division === 'Femenino' ? 'F' : null;
  return players.some(
    (player) =>
      playsModality(player, competition.modality) &&
      !grouped.has(player.id) &&
      (competition.modality === 'Equipos'
        ? player.category === competition.category
        : categoriesOf(player).includes(competition.category)) &&
      (gender === null || player.gender === gender),
  );
}

/** The competitions of a modality that have anyone (see hasPlayers). */
function peopledOf(
  competitions: Tournament['competitions'],
  modality: string,
  data: Tournament['data'],
): Tournament['competitions'] {
  // Who already plays the modality in a pair or team (in its category, not in the others).
  const grouped = new Set(
    [...data.pairs, ...data.teams]
      .filter((group) => group.modality === modality)
      .flatMap((group) => group.members.map((member) => member.id)),
  );
  return competitions.filter(
    (competition) =>
      competition.modality === modality && hasPlayers(competition, data.players, grouped),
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
          setOpen((value) => !value);
        }}
        className={`flex h-10 items-center gap-1.5 rounded-full border px-4 font-display text-sm font-medium transition-colors ${
          active
            ? `${activeTone} text-white`
            : 'border-white/10 text-neutral-300 hover:border-white/30 hover:text-white'
        }`}
      >
        {label}
        <ChevronDown
          className={`size-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute left-0 z-20 mt-2 min-w-52 animate-pop overflow-hidden rounded-2xl border border-white/10 bg-neutral-900/95 py-1.5 shadow-2xl shadow-black/60 backdrop-blur-xl"
        >
          {children(() => {
            setOpen(false);
          })}
        </div>
      )}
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
      className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-neutral-200 transition-colors hover:bg-neutral-800 disabled:cursor-not-allowed disabled:text-neutral-600 disabled:hover:bg-transparent"
    >
      <span className="grid size-4 shrink-0 place-items-center">
        {selected && <Check className="size-4 text-primary-300" aria-hidden="true" />}
        {disabled && <Lock className="size-3" aria-hidden="true" />}
      </span>
      <span className="flex-1">{label}</span>
      {count !== undefined && (
        <span className="rounded-full bg-neutral-800 px-1.5 text-[11px] text-neutral-400 tabular-nums">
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
  const peopled = peopledOf(competitions, modality, data);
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
                  const peopledThere = peopledOf(competitions, item.name, data);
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

      <span className="mx-1 hidden h-6 w-px bg-white/10 sm:block" aria-hidden="true" />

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
