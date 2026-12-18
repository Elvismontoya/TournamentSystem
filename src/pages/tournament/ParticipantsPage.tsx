import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Download,
  Filter,
  Info,
  LoaderCircle,
  Pencil,
  Search,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useUrlParam, useUrlQuery } from '../../features/navigation/useUrlParam.ts';
import { Link, useOutletContext } from 'react-router-dom';
import { categoriesOf, isDirectKnockout, isTeamCompetition, type Player } from '../../api/types.ts';
import { Button } from '../../components/ui/Button.tsx';
import { Pagination } from '../../components/ui/Pagination.tsx';
import { SectionHeader } from '../../components/ui/SectionHeader.tsx';
import { FREE_CATEGORY } from '../../constants/catalog.ts';
import { GENDER_BADGE } from '../../constants/colors.ts';
import { matchesPlayer } from '../../features/groupStage/display.ts';
import { PlayerBib } from '../../features/groupStage/PlayerBadges.tsx';
import { seedNumbers } from '../../features/participants/delegations.ts';
import { downloadPlayers } from '../../features/participants/exportPlayers.ts';
import { pairsInBracket } from '../../features/participants/pairs.ts';
import type { Tournament } from '../../features/tournament/useTournament.ts';
import { AddParticipantModal } from './AddParticipantModal.tsx';
import { EditParticipantModal } from './EditParticipantModal.tsx';
import { ImportRegistrationModal } from './ImportRegistrationModal.tsx';
import { RemoveAllParticipantsModal } from './RemoveAllParticipantsModal.tsx';
import { RemoveParticipantModal } from './RemoveParticipantModal.tsx';
import { SegmentedIndicator } from '../../components/ui/SegmentedIndicator.tsx';

// Registered players of the individual event (the only one for now), from the API. Two lists:
// the competition shown (ordered by ranking, with each player's seed in it) and every player
// of the tournament (ordered by Nr., the number that identifies them in the whole tournament).
// Being registered means the player plays: there is no confirmation status.

const AVATAR_TONES = [
  'bg-primary-500/20 text-primary-200',
  'bg-secondary-500/20 text-secondary-300',
  'bg-tertiary-500/20 text-tertiary-300',
  'bg-sky-500/20 text-sky-300',
];

function initials(name: string): string {
  return name
    .split(' ')
    .map((part) => part.charAt(0))
    .slice(0, 2)
    .join('');
}

const iconButtonClass =
  'grid size-8 place-items-center rounded-lg text-neutral-400 transition-colors hover:bg-neutral-800 hover:text-white';

type SortKey = 'seed' | 'bib' | 'name' | 'delegation' | 'gender' | 'category' | 'ranking';
interface Sort {
  key: SortKey;
  direction: 'asc' | 'desc';
}

/** Name of each column, as said in "Ordenado por …". */
const SORT_NAMES: Record<SortKey, string> = {
  seed: 'siembra',
  bib: 'Nr.',
  name: 'nombre',
  delegation: 'liga',
  gender: 'género',
  category: 'categoría',
  ranking: 'ranking',
};

/** "de menor a mayor", "de la A a la Z"… for a column and a direction. */
function directionText(key: SortKey, direction: Sort['direction']): string {
  const text = key === 'name' || key === 'delegation' || key === 'category' || key === 'gender';
  if (text) return direction === 'asc' ? 'de la A a la Z' : 'de la Z a la A';
  return direction === 'asc' ? 'de menor a mayor' : 'de mayor a menor';
}

/** The players sorted by a column; empty values (no ranking, no gender…) always last. */
function sortPlayers(players: Player[], sort: Sort | null, seeds: Map<string, number>): Player[] {
  if (!sort) return players;
  const valueOf = (player: Player): string | number | null => {
    switch (sort.key) {
      case 'seed':
        return seeds.get(player.id) ?? null;
      case 'bib':
        return player.bib;
      case 'name':
        return player.name;
      case 'delegation':
        return player.delegationCode ?? player.delegation;
      case 'gender':
        return player.gender;
      case 'category':
        return player.category;
      case 'ranking':
        return player.ranking;
    }
  };
  const sign = sort.direction === 'asc' ? 1 : -1;
  return players.toSorted((a, b) => {
    const [first, second] = [valueOf(a), valueOf(b)];
    if (first === null || first === '') return second === null || second === '' ? 0 : 1;
    if (second === null || second === '') return -1;
    const order =
      typeof first === 'number' && typeof second === 'number'
        ? first - second
        : String(first).localeCompare(String(second), 'es', { sensitivity: 'base' });
    // Ties by Nr., so the order is always the same.
    return order === 0 ? a.bib - b.bib : order * sign;
  });
}

/** A choice of a column's menu. */
interface MenuItem {
  label: string;
  icon: typeof ArrowUp;
  /** Highlighted: it's what the column has now. */
  current: boolean;
  onSelect: () => void;
  /** Shown apart, at the end ("Quitar orden"). */
  secondary?: boolean;
}

/**
 * A column title with a small menu button, like a spreadsheet's. The button shows `icon` and
 * stands out while the column is sorted or filtered (`active`).
 */
function ColumnMenu({
  label,
  name,
  active,
  icon: Icon,
  items,
  align = 'left',
}: {
  label: ReactNode;
  /** "Ordenar por Nr.", "Filtrar por género": the button's name. */
  name: string;
  active: boolean;
  icon: typeof ArrowUp;
  items: MenuItem[];
  align?: 'left' | 'right';
}) {
  // Where the menu opens (fixed, so the table's scroll box doesn't cut it), or null.
  const [menuAt, setMenuAt] = useState<{ top: number; left?: number; right?: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Closes on a click outside, Escape or scrolling.
  useEffect(() => {
    if (!menuAt) return;
    const close = (event: Event) => {
      if (event instanceof MouseEvent && menuRef.current?.contains(event.target as Node)) return;
      if (event instanceof KeyboardEvent && event.key !== 'Escape') return;
      setMenuAt(null);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [menuAt]);

  return (
    <span
      className={`inline-flex items-center gap-1.5 ${align === 'right' ? 'flex-row-reverse' : ''} ${
        active ? 'text-primary-300' : ''
      }`}
    >
      {label}
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={menuAt !== null}
        aria-label={name}
        title={name}
        onClick={(event) => {
          if (menuAt) {
            setMenuAt(null);
            return;
          }
          const box = event.currentTarget.getBoundingClientRect();
          // Under the button; a right-aligned column opens it towards the left.
          setMenuAt(
            align === 'right'
              ? { top: box.bottom + 4, right: window.innerWidth - box.right }
              : { top: box.bottom + 4, left: box.left },
          );
        }}
        className={`grid size-5 place-items-center rounded border transition-colors ${
          active
            ? 'border-primary-500/60 bg-primary-500/15 text-primary-200'
            : 'border-neutral-700 text-neutral-400 hover:border-neutral-500 hover:text-white'
        }`}
      >
        <Icon className="size-3" aria-hidden="true" />
      </button>
      {menuAt && (
        <div
          ref={menuRef}
          role="menu"
          style={menuAt}
          className="fixed z-30 w-max rounded-2xl border border-white/10 bg-neutral-900/95 p-1.5 backdrop-blur-xl font-sans text-sm tracking-normal whitespace-nowrap normal-case shadow-xl"
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={() => {
                item.onSelect();
                setMenuAt(null);
              }}
              className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left ${
                item.secondary ? 'mt-1 border-t border-white/10' : ''
              } ${
                item.current
                  ? 'bg-primary-500/15 text-primary-200'
                  : item.secondary
                    ? 'text-neutral-400 hover:bg-neutral-800 hover:text-white'
                    : 'text-neutral-200 hover:bg-neutral-800'
              }`}
            >
              <item.icon className="size-4 shrink-0" aria-hidden="true" />
              {item.label}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}

/** A column that sorts the table: ascending, descending, or back to the list's own order. */
function SortHeader({
  label,
  sortKey,
  sort,
  onSort,
  align = 'left',
}: {
  label: ReactNode;
  sortKey: SortKey;
  sort: Sort | null;
  onSort: (sort: Sort | null) => void;
  align?: 'left' | 'right';
}) {
  const active = sort?.key === sortKey;
  const items: MenuItem[] = (['asc', 'desc'] as const).map((direction) => ({
    label: `Ordenar ${directionText(sortKey, direction)}`,
    icon: direction === 'asc' ? ArrowUp : ArrowDown,
    current: active && sort.direction === direction,
    onSelect: () => {
      onSort({ key: sortKey, direction });
    },
  }));
  if (active) {
    items.push({
      label: 'Quitar orden',
      icon: X,
      current: false,
      secondary: true,
      onSelect: () => {
        onSort(null);
      },
    });
  }
  return (
    <ColumnMenu
      label={label}
      name={`Ordenar por ${SORT_NAMES[sortKey]}`}
      active={active}
      icon={!active ? ChevronDown : sort.direction === 'asc' ? ArrowUp : ArrowDown}
      items={items}
      align={align}
    />
  );
}

/** No filter on a column: everyone is shown. */
const ALL = 'all';

/** Players shown by gender: everyone, women or men. */
type GenderFilter = typeof ALL | 'F' | 'M';

/**
 * A column that filters the table (gender, category), not an order: the first choice shows
 * everyone (`ALL`), the others only the players with that value.
 */
function FilterHeader<Value extends string>({
  label,
  name,
  value,
  choices,
  onChange,
}: {
  label: ReactNode;
  /** "Filtrar por género". */
  name: string;
  value: Value;
  /** The first one is "everyone" (value ALL). */
  choices: { value: Value; label: string }[];
  onChange: (value: Value) => void;
}) {
  return (
    <ColumnMenu
      label={label}
      name={name}
      active={value !== ALL}
      icon={value === ALL ? ChevronDown : Filter}
      items={choices.map((choice) => ({
        label: choice.label,
        icon: choice.value === ALL ? Users : Filter,
        current: value === choice.value,
        onSelect: () => {
          onChange(choice.value);
        },
      }))}
    />
  );
}

/**
 * Seeds of a category's players, as in its competitions: by ranking (players without ranking
 * last, in registration order), counted apart in each branch (women, men) unless it's mixed.
 */
function categorySeeds(players: Player[], category: string, mixed: boolean): Map<string, number> {
  const seeds = new Map<string, number>();
  if (category === ALL) return seeds;
  const inCategory = players.filter((player) => categoriesOf(player).includes(category));
  const branches = mixed
    ? [inCategory]
    : (['F', 'M'] as const).map((gender) =>
        inCategory.filter((player) => player.gender === gender),
      );
  for (const branch of branches) {
    // Stable sort: equal rankings keep the registration order, as the server's.
    branch
      .toSorted((a, b) => (b.ranking ?? -1) - (a.ranking ?? -1))
      .forEach((player, index) => seeds.set(player.id, index + 1));
  }
  return seeds;
}

/** A filter select of the phone layout; highlighted while it filters. */
function mobileSelectClass(active: boolean): string {
  return `h-11 w-full rounded-lg border px-3 text-sm focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30 focus:outline-none ${
    active
      ? 'border-primary-500/60 bg-primary-500/10 text-primary-100'
      : 'border-white/10 bg-neutral-900 text-neutral-100'
  }`;
}

/** aria-sort of a column header. */
function ariaSort(sort: Sort | null, key: SortKey): 'ascending' | 'descending' | undefined {
  if (sort?.key !== key) return undefined;
  return sort.direction === 'asc' ? 'ascending' : 'descending';
}

type OpenModal =
  | 'add'
  | 'import'
  | 'removeAll'
  | { kind: 'edit'; player: Player }
  | { kind: 'remove'; player: Player }
  | null;

export function ParticipantsPage() {
  const tournament = useOutletContext<Tournament>();
  const {
    view,
    canEdit,
    addPlayer,
    updatePlayer,
    removePlayer,
    removeAllPlayers,
    previewSheets,
    importSheets,
  } = tournament;
  const { players, seedIds, groupStage, knockout, settings, category } = view;
  // A doubles (or team) competition has pairs (teams), not players: every player is listed,
  // and its pairs and teams are in their own sections.
  const pairsShown = isDirectKnockout(view.competition) || isTeamCompetition(view.competition);
  // The top players by ranking head one group each (decided by the server).
  const SEEDS = seedIds.length;
  const [openModal, setOpenModal] = useState<OpenModal>(null);
  // The player just added: their row flashes green once (also with "Añadir y crear otro").
  const [addedId, setAddedId] = useState<string | null>(null);
  // The search and the list shown live in the URL (kept on reload and in a shared link).
  const [query, setQuery] = useUrlQuery();
  // 'competition' (?ver=categoria): the competition shown; 'all': every player (the default).
  const [scopeParam, setScopeParam] = useUrlParam('ver');
  const scope = scopeParam === 'categoria' ? 'competition' : 'all';
  const setScope = (value: 'competition' | 'all') => {
    setScopeParam(value === 'competition' ? 'categoria' : null);
  };
  const showAll = scope === 'all' || pairsShown;
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [sort, setSort] = useState<Sort | null>(null);
  const [gender, setGender] = useState<GenderFilter>(ALL);
  // Category shown in "Todos los inscritos" (ALL = every category).
  const [categoryFilter, setCategoryFilter] = useState<string>(ALL);
  // Seeds are per competition: the one shown, or in "Todos los inscritos" the category filtered
  // (one seed list per branch, as each branch is its own competition).
  const showSeed = !showAll || categoryFilter !== ALL;
  const seeds = showAll
    ? categorySeeds(
        view.allPlayers,
        categoryFilter,
        // Libre is always mixed: men and women in a single seeding.
        settings.divisions.includes('Mixto') || categoryFilter === FREE_CATEGORY,
      )
    : seedNumbers(players);
  const closeModal = () => {
    setOpenModal(null);
  };
  // Downloading every player as Excel ("Todos" and a sheet per category).
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const download = () => {
    setDownloading(true);
    setDownloadError(null);
    downloadPlayers(
      {
        players: view.allPlayers,
        pairs: view.allPairs,
        teams: view.allTeams,
        categories: settings.categories,
        modalities: settings.modalities,
        mixed: settings.divisions.includes('Mixto'),
      },
      `participantes-${view.id}.xlsx`,
    )
      .catch(() => {
        setDownloadError('No se pudo descargar la lista de participantes.');
      })
      .finally(() => {
        setDownloading(false);
      });
  };

  /** Name of the group a player is in, or null (not drawn yet, or "sin grupo"). */
  const groupNameOf = (player: Player) =>
    groupStage?.groups.find((group) => group.players.some((member) => member.id === player.id))
      ?.name ?? null;
  /** The pairs a player plays in (doubles, mixed doubles). */
  const pairsOfPlayer = (player: Player) =>
    view.allPairs.filter((pair) => pair.members.some((member) => member.id === player.id));

  const listed = showAll ? view.allPlayers.toSorted((a, b) => a.bib - b.bib) : players;
  // Sorted by the column chosen (none: the list's own order, by ranking or by Nr.).
  const matching = sortPlayers(
    listed.filter(
      (player) =>
        matchesPlayer(player, query) &&
        (gender === ALL || player.gender === gender) &&
        // Only "Todos los inscritos" has the category column (a competition is one category).
        (!showAll || categoryFilter === ALL || categoriesOf(player).includes(categoryFilter)),
    ),
    sort,
    seeds,
  );
  const sortBy = (next: Sort | null) => {
    setSort(next);
    setPage(1);
  };
  const headerProps = (key: SortKey) => ({ sortKey: key, sort, onSort: sortBy });
  // The page asked for, kept within the pages there are (e.g. after removing players).
  const pages = Math.max(1, Math.ceil(matching.length / pageSize));
  const currentPage = Math.min(page, pages);
  const firstRow = (currentPage - 1) * pageSize;
  const visiblePlayers = matching.slice(firstRow, firstRow + pageSize);

  const registered = players.length;
  // Registered after the group draw: they wait in "Sin grupo" until placed.
  const withoutGroup = groupStage?.withoutGroup ?? [];

  return (
    <div className="page-stack">
      <SectionHeader
        dock
        title="Participantes"
        text={
          showAll
            ? `Todo el torneo · ${String(view.allPlayers.length)} ${view.allPlayers.length === 1 ? 'jugador inscrito' : 'jugadores inscritos'}, por Nr.`
            : `${category} · individual · ${String(registered)} ${registered === 1 ? 'jugador inscrito' : 'jugadores inscritos'}, por ranking.`
        }
      >
        {/* Anyone who sees the list may download it. */}
        <Button
          variant="outlined"
          disabled={view.allPlayers.length === 0 || downloading}
          onClick={download}
        >
          {downloading ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="size-4" aria-hidden="true" />
          )}
          Descargar listado
        </Button>
        {/* Registering and removing players: only the organizer. */}
        {canEdit && (
          <>
            <button
              type="button"
              disabled={view.allPlayers.length === 0}
              onClick={() => {
                setOpenModal('removeAll');
              }}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-red-500/40 px-5 font-display text-xs font-semibold tracking-wider text-red-300 uppercase hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Eliminar todos
            </button>
            <Button
              variant="outlined"
              onClick={() => {
                setOpenModal('import');
              }}
            >
              <Upload className="size-4" aria-hidden="true" />
              Importar lista
            </Button>
            <Button
              onClick={() => {
                setOpenModal('add');
              }}
            >
              <UserPlus className="size-4" aria-hidden="true" />
              Añadir jugador
            </Button>
          </>
        )}
      </SectionHeader>

      {downloadError && (
        <p role="alert" className="text-sm text-red-300">
          {downloadError}
        </p>
      )}

      {canEdit && withoutGroup.length > 0 && (
        <p className="flex items-start gap-2 rounded-xl border border-tertiary-500/40 bg-tertiary-500/10 px-4 py-3 text-sm text-tertiary-200">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            Los grupos ya están sorteados:{' '}
            {withoutGroup.length === 1
              ? '1 jugador está sin grupo'
              : `${String(withoutGroup.length)} jugadores están sin grupo`}
            . En{' '}
            <Link to="../grupos" relative="path" className="font-medium underline">
              Grupos
            </Link>{' '}
            puedes ubicarlos con «Editar» (escribiendo su Nr.) o volver a sortear.
          </span>
        </p>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Qué jugadores ver"
          className="relative flex rounded-full border border-white/10 bg-neutral-900/80 p-1"
        >
          <SegmentedIndicator active={showAll} />
          {(
            [
              ['all', 'Todos los inscritos'],
              // A doubles competition lists pairs (below), not players.
              ...(pairsShown ? [] : [['competition', category] as const]),
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={(showAll ? 'all' : 'competition') === value}
              data-segment-active={(showAll ? 'all' : 'competition') === value}
              onClick={() => {
                setScope(value);
                setPage(1);
                // Each list starts in its own order (the seed column only exists in one).
                setSort(null);
              }}
              className={`relative rounded-full px-4 py-1.5 font-display text-xs font-semibold tracking-wider uppercase transition-colors ${
                (showAll ? 'all' : 'competition') === value
                  ? 'text-white'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex w-full flex-wrap gap-3 sm:w-auto">
          <label className="relative block w-full sm:w-72">
            <span className="sr-only">Buscar jugador</span>
            <Search
              className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-neutral-500"
              aria-hidden="true"
            />
            <input
              type="search"
              autoComplete="off"
              spellCheck={false}
              placeholder="Nr., nombre o liga…"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              className="h-11 w-full rounded-full border border-white/10 bg-neutral-900/80 pr-4 pl-10 text-sm text-neutral-100 placeholder:text-neutral-500 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30 focus:outline-none"
            />
          </label>
          {/* On a phone the Género and Categoría columns are hidden: their filters go here. */}
          <div className="flex w-full gap-3 sm:hidden">
            <label className="flex-1">
              <span className="sr-only">Filtrar por género</span>
              <select
                value={gender}
                onChange={(event) => {
                  setGender(event.target.value as GenderFilter);
                  setPage(1);
                }}
                className={mobileSelectClass(gender !== ALL)}
              >
                <option value={ALL}>Género: todos</option>
                <option value="F">Solo femenino</option>
                <option value="M">Solo masculino</option>
              </select>
            </label>
            {showAll && (
              <label className="flex-1">
                <span className="sr-only">Filtrar por categoría</span>
                <select
                  value={categoryFilter}
                  onChange={(event) => {
                    setCategoryFilter(event.target.value);
                    setPage(1);
                  }}
                  className={mobileSelectClass(categoryFilter !== ALL)}
                >
                  <option value={ALL}>Categoría: todas</option>
                  {settings.categories.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </div>
      </div>

      {/* Players table */}
      <div className="overflow-x-auto rounded-3xl border border-white/10 bg-neutral-900/45">
        <table className="w-full text-sm">
          <caption className="sr-only">
            {showAll
              ? 'Todos los jugadores del torneo, por Nr.'
              : 'Jugadores de la competencia, por ranking'}
          </caption>
          <thead>
            <tr className="border-b border-white/10 text-left font-display text-xs tracking-wider text-neutral-500 uppercase">
              {showSeed && (
                <th
                  scope="col"
                  aria-sort={ariaSort(sort, 'seed')}
                  className="w-12 py-3 pr-1 pl-4 font-medium sm:w-24 sm:px-5"
                >
                  <SortHeader
                    {...headerProps('seed')}
                    label={
                      <abbr
                        title="Siembra en la categoría (1 = mejor ranking)"
                        className="no-underline"
                      >
                        <span className="hidden sm:inline">Siembra</span>
                        <span className="sm:hidden">#</span>
                      </abbr>
                    }
                  />
                </th>
              )}
              <th
                scope="col"
                aria-sort={ariaSort(sort, 'bib')}
                className={`w-16 py-3 font-medium ${showSeed ? 'px-2' : 'pr-2 pl-4 sm:pl-5'}`}
              >
                <SortHeader
                  {...headerProps('bib')}
                  label={
                    <abbr title="Número del jugador" className="no-underline">
                      Nr.
                    </abbr>
                  }
                />
              </th>
              <th scope="col" aria-sort={ariaSort(sort, 'name')} className="px-3 py-3 font-medium">
                <SortHeader {...headerProps('name')} label="Jugador" />
              </th>
              <th
                scope="col"
                aria-sort={ariaSort(sort, 'delegation')}
                className="hidden px-3 py-3 font-medium md:table-cell"
              >
                <SortHeader {...headerProps('delegation')} label="Liga" />
              </th>
              <th scope="col" className="hidden px-3 py-3 font-medium sm:table-cell">
                <FilterHeader<GenderFilter>
                  name="Filtrar por género"
                  value={gender}
                  choices={[
                    { value: ALL, label: 'Todos' },
                    { value: 'F', label: 'Solo femenino' },
                    { value: 'M', label: 'Solo masculino' },
                  ]}
                  onChange={(value) => {
                    setGender(value);
                    setPage(1);
                  }}
                  label={
                    <abbr title="Género" className="no-underline">
                      Gén.
                    </abbr>
                  }
                />
              </th>
              {showAll && (
                <th scope="col" className="hidden px-3 py-3 font-medium sm:table-cell">
                  <FilterHeader<string>
                    label="Categoría"
                    name="Filtrar por categoría"
                    value={categoryFilter}
                    choices={[
                      { value: ALL, label: 'Todas' },
                      ...settings.categories.map((name) => ({ value: name, label: name })),
                    ]}
                    onChange={(value) => {
                      setCategoryFilter(value);
                      setPage(1);
                    }}
                  />
                </th>
              )}
              <th
                scope="col"
                aria-sort={ariaSort(sort, 'ranking')}
                className="hidden px-3 py-3 text-right font-medium sm:table-cell"
              >
                <SortHeader {...headerProps('ranking')} label="Ranking" align="right" />
              </th>
              {canEdit && (
                <th scope="col" className="py-3 pr-4 sm:px-5">
                  <span className="sr-only">Acciones</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {matching.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-8 text-center text-sm text-neutral-400">
                  {listed.length === 0
                    ? 'Todavía no hay jugadores inscritos.'
                    : gender === ALL && (!showAll || categoryFilter === ALL)
                      ? 'Ningún jugador coincide con la búsqueda.'
                      : 'Ningún jugador coincide con los filtros: cambia el de género o el de categoría.'}
                </td>
              </tr>
            )}
            {visiblePlayers.map((player, index) => {
              const seed = seeds.get(player.id) ?? 0;
              // The best seeds head one group each in the draw (known for the competition shown).
              const headsGroup = !showAll && seedIds.includes(player.id);
              return (
                <tr
                  key={player.id}
                  className={`transition-colors hover:bg-neutral-850 ${
                    player.id === addedId ? 'row-flash' : ''
                  }`}
                  onAnimationEnd={(event) => {
                    if (event.target === event.currentTarget) setAddedId(null);
                  }}
                >
                  {showSeed && (
                    <td className="py-3 pr-1 pl-4 sm:px-5">
                      <span
                        title={headsGroup ? 'Cabeza de serie: encabeza un grupo' : undefined}
                        className={`inline-grid size-7 place-items-center rounded-md font-display text-xs font-bold tabular-nums ${
                          headsGroup
                            ? 'bg-tertiary-500/15 text-tertiary-300'
                            : 'bg-neutral-800 text-neutral-300'
                        }`}
                      >
                        {seed}
                      </span>
                    </td>
                  )}
                  <td className={`py-3 ${showSeed ? 'px-2' : 'pr-2 pl-4 sm:pl-5'}`}>
                    <PlayerBib value={player.bib} />
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-3">
                      <span
                        className={`grid size-8 shrink-0 place-items-center rounded-full font-display text-xs font-semibold ${
                          AVATAR_TONES[(firstRow + index) % AVATAR_TONES.length] ?? ''
                        }`}
                        aria-hidden="true"
                      >
                        {initials(player.name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-white">{player.name}</p>
                        {/* On small screens the hidden columns go here: league (and ranking). */}
                        <p className="truncate text-xs text-neutral-500 md:hidden">
                          {player.delegationCode ?? player.delegation}
                          <span className="sm:hidden">
                            {' · '}
                            {player.ranking === null
                              ? 'sin ranking'
                              : `${String(player.ranking)} pts`}
                          </span>
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="hidden px-3 py-3 text-neutral-300 md:table-cell">
                    <span className="flex items-center gap-2">
                      {player.delegationCode && (
                        <span className="rounded bg-neutral-800 px-1.5 py-0.5 font-display text-[11px] font-bold text-neutral-200">
                          {player.delegationCode}
                        </span>
                      )}
                      <span className="truncate">{player.delegation}</span>
                    </span>
                  </td>
                  <td className="hidden px-3 py-3 text-neutral-300 sm:table-cell">
                    {player.gender ? (
                      <span
                        className={`inline-grid size-6 place-items-center rounded-full font-display text-xs font-bold ${GENDER_BADGE[player.gender]}`}
                      >
                        {player.gender}
                      </span>
                    ) : (
                      <span className="text-neutral-500">—</span>
                    )}
                  </td>
                  {showAll && (
                    <td className="hidden px-3 py-3 text-neutral-300 sm:table-cell">
                      {/* Filtered by a category: that one; otherwise every one they play,
                          in the tournament's order. */}
                      {categoryFilter !== ALL
                        ? categoryFilter
                        : settings.categories
                            .filter((name) => categoriesOf(player).includes(name))
                            .join(', ') || <span className="text-neutral-500">—</span>}
                    </td>
                  )}
                  <td className="hidden px-2 py-3 text-right font-display text-neutral-100 tabular-nums sm:table-cell sm:px-3">
                    {player.ranking ?? <span className="text-neutral-500">—</span>}
                  </td>
                  {canEdit && (
                    <td className="py-3 pr-4 sm:px-5">
                      <div className="flex justify-end gap-0.5 sm:gap-1">
                        <button
                          type="button"
                          aria-label={`Editar a ${player.name}`}
                          title="Editar"
                          onClick={() => {
                            setOpenModal({ kind: 'edit', player });
                          }}
                          className={iconButtonClass}
                        >
                          <Pencil className="size-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Eliminar a ${player.name}`}
                          title="Eliminar"
                          onClick={() => {
                            setOpenModal({ kind: 'remove', player });
                          }}
                          className={`${iconButtonClass} hover:bg-red-500/10 hover:text-red-300`}
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
        {matching.length > 0 && (
          <Pagination
            page={currentPage}
            pageSize={pageSize}
            total={matching.length}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        )}
      </div>

      <p className="flex items-start gap-2 text-sm text-neutral-400">
        <Info className="mt-0.5 size-4 shrink-0 text-primary-300" aria-hidden="true" />
        {showAll
          ? 'El Nr. identifica al jugador en todo el torneo (por ejemplo, para cambiarlo de grupo). La siembra es por categoría: elige una competencia para verla.'
          : `La siembra es el orden por ranking en la categoría. Las ${String(SEEDS)} primeras (en dorado) encabezan un grupo cada una y el resto se reparte en serpiente en el sorteo.`}
      </p>

      {/* The pairs are formed in each doubles competition (its "Parejas" section). */}
      {settings.modalities.some(
        (modality) => modality === 'Dobles' || modality === 'Dobles mixtos',
      ) && (
        <p className="flex items-start gap-2 text-sm text-neutral-400">
          <Users className="mt-0.5 size-4 shrink-0 text-primary-300" aria-hidden="true" />
          Las parejas de dobles y mixtos se arman en la sección Parejas: elige Dobles o Dobles
          mixtos en «Modalidad», arriba.
        </p>
      )}
      {/* The teams, in a team competition's "Equipos" section. */}
      {settings.modalities.includes('Equipos') && (
        <p className="flex items-start gap-2 text-sm text-neutral-400">
          <Users className="mt-0.5 size-4 shrink-0 text-primary-300" aria-hidden="true" />
          Los equipos se arman en la sección Equipos: elige Equipos en «Modalidad», arriba.
        </p>
      )}

      {/* Mounted only while open, so each time starts with an empty form. */}
      {openModal === 'add' && (
        <AddParticipantModal
          open
          onClose={closeModal}
          categories={settings.categories}
          defaultCategory={view.competition.category}
          defaultGender={
            view.competition.division === 'Femenino'
              ? 'F'
              : view.competition.division === 'Masculino'
                ? 'M'
                : null
          }
          players={view.allPlayers}
          onAdd={async (entry) => {
            const player = await addPlayer(entry);
            setAddedId(player.id);
            return player;
          }}
        />
      )}
      {typeof openModal === 'object' && openModal?.kind === 'edit' && (
        <EditParticipantModal
          player={openModal.player}
          players={view.allPlayers}
          categories={settings.categories}
          onClose={closeModal}
          onSave={updatePlayer}
        />
      )}
      {typeof openModal === 'object' && openModal?.kind === 'remove' && (
        <RemoveParticipantModal
          player={openModal.player}
          groupName={groupNameOf(openModal.player)}
          pairs={pairsOfPlayer(openModal.player)}
          pairInBracket={pairsOfPlayer(openModal.player).some((pair) =>
            pairsInBracket(tournament.data).has(pair.id),
          )}
          onClose={closeModal}
          onRemove={removePlayer}
        />
      )}
      {openModal === 'import' && (
        <ImportRegistrationModal
          onClose={closeModal}
          tournamentName={tournament.data.name}
          competitions={tournament.data.categories}
          players={view.allPlayers}
          onPreview={previewSheets}
          onImport={importSheets}
        />
      )}
      {openModal === 'removeAll' && (
        <RemoveAllParticipantsModal
          registered={view.allPlayers.length}
          categories={settings.categories.length}
          drawn={groupStage !== null}
          hasResults={Boolean(groupStage?.hasResults) || Boolean(knockout?.hasResults)}
          onClose={closeModal}
          onRemoveAll={removeAllPlayers}
        />
      )}
    </div>
  );
}
