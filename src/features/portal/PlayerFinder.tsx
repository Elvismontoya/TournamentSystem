import { ChevronRight, Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { publicPath, type PublicTournament } from '../../api/public.ts';
import { searchKey } from './format.ts';

type Players = PublicTournament['players'];

/** Most players listed while typing. */
const MAX_FOUND = 8;

/** The players a query finds (by name, or by Nr. when it is a number), and whether it searched. */
function findPlayers(players: Players, query: string) {
  const words = searchKey(query);
  const bib = /^\d+$/.test(words) ? Number(words) : null;
  // Two letters at least (or a Nr.) before anything is searched.
  const searching = words.length >= 2 || bib !== null;
  const found = !searching
    ? []
    : players
        .filter((player) =>
          bib === null ? searchKey(player.name).includes(words) : player.bib === bib,
        )
        .toSorted((a, b) => a.name.localeCompare(b.name, 'es'));
  return { searching, found };
}

/** The search box: the magnifier, the field and the button that empties it. */
function SearchField({
  query,
  onChange,
  compact,
}: {
  query: string;
  onChange: (query: string) => void;
  compact: boolean;
}) {
  return (
    <label className={`flex items-center ${compact ? 'h-10 gap-2.5 px-3' : 'gap-3 px-2.5 py-1.5'}`}>
      <Search
        className={`shrink-0 text-court-muted ${compact ? 'size-4' : 'size-5'}`}
        aria-hidden="true"
      />
      <span className="sr-only">Buscar jugador</span>
      <input
        type="search"
        value={query}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        placeholder={compact ? 'Busca tu nombre o Nr.' : 'Nombre o Nr.'}
        autoComplete="off"
        className="min-w-0 flex-1 bg-transparent text-base outline-none [&::-webkit-search-cancel-button]:appearance-none placeholder:text-court-muted"
      />
      {query !== '' && (
        <button
          type="button"
          onClick={() => {
            onChange('');
          }}
          aria-label="Borrar la búsqueda"
          className="grid size-7 place-items-center rounded-full text-court-muted hover:bg-court-raise active:bg-court-raise"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      )}
    </label>
  );
}

/** What a search found: each player (to their page), or that nobody matches. */
function FoundPlayers({
  code,
  query,
  found,
  onPick,
}: {
  code: string;
  query: string;
  found: Players;
  onPick?: () => void;
}) {
  if (found.length === 0) {
    return (
      <p className="px-1 py-2 text-sm text-court-muted">
        Nadie con «{query.trim()}» en este torneo.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-court-line">
      {found.slice(0, MAX_FOUND).map((player) => (
        <li key={player.id}>
          <Link
            to={`${publicPath(code)}/jugador/${encodeURIComponent(player.id)}`}
            onClick={onPick}
            className="flex items-center gap-3 rounded-lg px-1 py-2.5 hover:bg-court-raise active:bg-court-raise"
          >
            <span className="grid h-7 min-w-9 shrink-0 place-items-center rounded-md bg-court-raise px-1.5 text-xs font-semibold text-court-ink tabular-nums">
              {player.bib}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-court-ink">{player.name}</span>
              <span className="block truncate text-xs text-court-muted">
                {[player.delegation, player.category].filter(Boolean).join(' · ')}
              </span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-court-muted" aria-hidden="true" />
          </Link>
        </li>
      ))}
      {found.length > MAX_FOUND && (
        <li className="px-1 py-2 text-xs text-court-muted">
          Y {found.length - MAX_FOUND} más: escribe más del nombre.
        </li>
      )}
    </ul>
  );
}

/**
 * «¿Dónde juegas?», in the tournament's header on Inicio (on its photo): a player finds themself
 * by name (or their Nr.) and goes to their page, with their matches, times and tables. What it
 * finds opens under the box, inside the same card.
 */
export function PlayerFinder({ code, players }: { code: string; players: Players }) {
  const [query, setQuery] = useState('');
  const { searching, found } = findPlayers(players, query);

  return (
    <section aria-labelledby="buscar-jugador" className="w-full">
      <h2 id="buscar-jugador" className="font-display text-lg leading-tight font-semibold">
        ¿Dónde juegas?
      </h2>
      <p className="mt-0.5 text-sm text-white/85">
        Tu nombre o tu Nr.: tus partidos, horarios y mesas.
      </p>
      <div className="mt-3 rounded-2xl bg-court-surface/85 p-1.5 text-court-ink shadow-[0_18px_40px_-16px_rgb(0_0_0/0.8)] ring-1 ring-white/10 backdrop-blur-xl focus-within:ring-4 focus-within:ring-court-ball/50">
        <SearchField query={query} onChange={setQuery} compact={false} />
        {/* Always there, so what it finds is read out as it changes. */}
        <div aria-live="polite">
          {searching && (
            <div className="mt-1.5 border-t border-court-line px-1.5 pt-1">
              <FoundPlayers code={code} query={query} found={found} />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/**
 * The same search, slim, for the bar that stays on top of every page of the tournament: what it
 * finds opens in a card under it, over the page. A click outside or Escape closes it; choosing
 * a player empties it.
 */
export function PlayerSearch({ code, players }: { code: string; players: Players }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const { searching, found } = findPlayers(players, query);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div
      ref={box}
      role="search"
      aria-label="Buscar jugador"
      onFocus={() => {
        setOpen(true);
      }}
      className="relative"
    >
      <div className="rounded-xl bg-court-surface text-court-ink ring-1 ring-court-line transition-shadow focus-within:ring-2 focus-within:ring-court-ball/60">
        <SearchField
          query={query}
          onChange={(value) => {
            setQuery(value);
            setOpen(true);
          }}
          compact
        />
      </div>
      <div aria-live="polite">
        {open && searching && (
          <div className="absolute inset-x-0 top-full z-30 mt-2 max-h-[min(24rem,60svh)] overflow-y-auto rounded-2xl border border-court-line bg-court-surface p-1.5 shadow-[0_24px_48px_-16px_rgb(0_0_0/0.85)]">
            <FoundPlayers
              code={code}
              query={query}
              found={found}
              onPick={() => {
                setQuery('');
                setOpen(false);
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
