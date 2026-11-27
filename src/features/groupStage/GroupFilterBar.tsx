import { Search, X } from 'lucide-react';

interface GroupFilterBarProps {
  query: string;
  onQueryChange: (query: string) => void;
}

/** Search box of the groups and matches: a player name or a group number. */
export function GroupFilterBar({ query, onQueryChange }: GroupFilterBarProps) {
  return (
    <div className="flex justify-end">
      <label className="relative block w-full sm:w-72">
        <span className="sr-only">Buscar jugador o número de grupo</span>
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-500"
          aria-hidden="true"
        />
        <input
          type="text"
          value={query}
          onChange={(event) => {
            onQueryChange(event.target.value);
          }}
          placeholder="Buscar jugador o n.º de grupo"
          className="h-10 w-full rounded-lg border border-neutral-800 bg-neutral-900 pr-9 pl-9 text-sm text-neutral-100 placeholder:text-neutral-500 focus:border-primary-500 focus:outline-none"
        />
        {query && (
          <button
            type="button"
            aria-label="Borrar búsqueda"
            onClick={() => {
              onQueryChange('');
            }}
            className="absolute top-1/2 right-2 grid size-6 -translate-y-1/2 place-items-center rounded text-neutral-500 hover:text-white"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </label>
    </div>
  );
}
