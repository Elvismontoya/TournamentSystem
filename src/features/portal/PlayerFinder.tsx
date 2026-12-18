import { ChevronRight, Search, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { publicPath, type PublicTournament } from '../../api/public.ts';
import { searchKey } from './format.ts';

/** Most players listed while typing. */
const MAX_FOUND = 8;

/**
 * «¿Dónde juegas?», in the tournament's header (on its photo): a player finds themself by name
 * (or their Nr.) and goes to their page, with their matches, times and tables. What it finds
 * opens under the box, inside the same white card.
 */
export function PlayerFinder({
  code,
  players,
}: {
  code: string;
  players: PublicTournament['players'];
}) {
  const [query, setQuery] = useState('');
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

  return (
    <section aria-labelledby="buscar-jugador" className="w-full">
      <h2 id="buscar-jugador" className="font-display text-lg leading-tight font-semibold">
        ¿Dónde juegas?
      </h2>
      <p className="mt-0.5 text-sm text-white/85">
        Tu nombre o tu Nr.: tus partidos, horarios y mesas.
      </p>
      <div className="mt-3 rounded-2xl bg-court-surface/85 p-1.5 text-court-ink shadow-[0_18px_40px_-16px_rgb(0_0_0/0.8)] ring-1 ring-white/10 backdrop-blur-xl focus-within:ring-4 focus-within:ring-court-ball/50">
        <label className="flex items-center gap-3 px-2.5 py-1.5">
          <Search className="size-5 shrink-0 text-court-muted" aria-hidden="true" />
          <span className="sr-only">Buscar jugador</span>
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
            placeholder="Nombre o Nr."
            autoComplete="off"
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-court-muted"
          />
          {query !== '' && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
              }}
              aria-label="Borrar la búsqueda"
              className="grid size-7 place-items-center rounded-full text-court-muted hover:bg-court-raise active:bg-court-raise"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </label>
        {/* Always there, so what it finds is read out as it changes. */}
        <div aria-live="polite">
          {searching && (
            <div className="mt-1.5 border-t border-court-line px-1.5 pt-1">
              {found.length === 0 ? (
                <p className="px-1 py-2 text-sm text-court-muted">
                  Nadie con «{query.trim()}» en este torneo.
                </p>
              ) : (
                <ul className="divide-y divide-court-line">
                  {found.slice(0, MAX_FOUND).map((player) => (
                    <li key={player.id}>
                      <Link
                        to={`${publicPath(code)}/jugador/${encodeURIComponent(player.id)}`}
                        className="flex items-center gap-3 rounded-lg px-1 py-2.5 hover:bg-court-raise active:bg-court-raise"
                      >
                        <span className="grid h-7 min-w-9 shrink-0 place-items-center rounded-md bg-court-raise px-1.5 text-xs font-semibold text-court-ink tabular-nums">
                          {player.bib}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold text-court-ink">
                            {player.name}
                          </span>
                          <span className="block truncate text-xs text-court-muted">
                            {[player.delegation, player.category].filter(Boolean).join(' · ')}
                          </span>
                        </span>
                        <ChevronRight
                          className="size-4 shrink-0 text-court-muted"
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  ))}
                  {found.length > MAX_FOUND && (
                    <li className="px-1 py-2 text-xs text-court-muted">
                      Y {found.length - MAX_FOUND} más: escribe más del nombre.
                    </li>
                  )}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
