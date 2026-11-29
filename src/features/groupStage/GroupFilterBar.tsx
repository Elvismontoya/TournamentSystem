import { Search, X } from 'lucide-react';

interface GroupFilterBarProps {
  query: string;
  onQueryChange: (query: string) => void;
}

/** Search box of the groups and matches: a player's Nr., name or league, or a group. */
export function GroupFilterBar({ query, onQueryChange }: GroupFilterBarProps) {
  return (
    <div className="flex justify-end">
      <label className="relative block w-full sm:w-72">
        <span className="sr-only">Buscar por Nr. o nombre del jugador, o por grupo</span>
        <Search
          className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-neutral-500"
          aria-hidden="true"
        />
        <input
          type="text"
          value={query}
          onChange={(event) => {
            onQueryChange(event.target.value);
          }}
          placeholder="Nr., nombre o grupo (g3)"
          title="Nr. del jugador (12), nombre o liga, o grupo (g3). Un número solo busca el grupo y el Nr."
          className="h-11 w-full rounded-full border border-white/10 bg-neutral-900/80 pr-10 pl-10 backdrop-blur-md text-sm text-neutral-100 placeholder:text-neutral-500 focus:border-primary-500 focus:outline-none"
        />
        {query && (
          <button
            type="button"
            aria-label="Borrar búsqueda"
            onClick={() => {
              onQueryChange('');
            }}
            className="absolute top-1/2 right-3 grid size-6 -translate-y-1/2 place-items-center rounded-full text-neutral-500 hover:text-white"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </label>
    </div>
  );
}
