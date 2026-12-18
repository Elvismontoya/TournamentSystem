import { ChevronRight, Search, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { publicPath } from '../../api/public.ts';
import { searchKey } from './format.ts';
import { usePortal } from './usePortal.ts';

/** Most players listed while typing. */
const MAX_FOUND = 8;

/**
 * «¿Dónde juegas?»: a player finds themself by name (or their Nr.) and goes to their page,
 * with their matches, times and tables.
 */
export function PlayerFinder() {
  const { data, code } = usePortal();
  const [query, setQuery] = useState('');
  const words = searchKey(query);
  const bib = /^\d+$/.test(words) ? Number(words) : null;
  const found =
    words.length < 2 && bib === null
      ? []
      : data.players
          .filter((player) =>
            bib === null ? searchKey(player.name).includes(words) : player.bib === bib,
          )
          .toSorted((a, b) => a.name.localeCompare(b.name, 'es'));

  return (
    <section
      aria-labelledby="buscar-jugador"
      className="rounded-2xl border border-court-line bg-court-surface p-4 sm:p-5"
    >
      <h2 id="buscar-jugador" className="font-display text-lg font-semibold">
        ¿Dónde juegas?
      </h2>
      <p className="mt-1 text-sm text-court-muted">
        Busca tu nombre o tu Nr. y mira tus partidos, horarios y mesas.
      </p>
      <label className="mt-3 flex items-center gap-3 rounded-xl border border-court-line bg-court-bg px-3.5 py-2.5 focus-within:border-court-blue focus-within:ring-2 focus-within:ring-court-blue/20">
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
            className="grid size-7 place-items-center rounded-full text-court-muted hover:bg-court-surface"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </label>
      {words !== '' && (
        <div aria-live="polite" className="mt-2">
          {found.length === 0 ? (
            (words.length >= 2 || bib !== null) && (
              <p className="px-1 py-2 text-sm text-court-muted">
                Nadie con «{query.trim()}» en este torneo.
              </p>
            )
          ) : (
            <ul className="divide-y divide-court-line">
              {found.slice(0, MAX_FOUND).map((player) => (
                <li key={player.id}>
                  <Link
                    to={`${publicPath(code)}/jugador/${encodeURIComponent(player.id)}`}
                    className="flex items-center gap-3 rounded-lg px-1 py-2.5 hover:bg-court-bg"
                  >
                    <span className="grid h-7 min-w-9 shrink-0 place-items-center rounded-md bg-court-bg px-1.5 text-xs font-semibold text-court-deep tabular-nums">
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
          )}
        </div>
      )}
    </section>
  );
}
