import { Search, X } from 'lucide-react';

interface GroupFilterBarProps {
  query: string;
  onQueryChange: (query: string) => void;
  /** Also a match by its Match ID ("#23"), in Partidos. */
  byMatchId?: boolean;
  /** No groups to search (Llaves): a player or a match only. */
  noGroups?: boolean;
}

/** Search box of the groups and matches: a player's Nr., name or league, or a group. */
export function GroupFilterBar({
  query,
  onQueryChange,
  byMatchId = false,
  noGroups = false,
}: GroupFilterBarProps) {
  // Short enough to fit the box; the title gives the details.
  const placeholder = noGroups
    ? 'Nr., nombre o partido (#23)…'
    : byMatchId
      ? 'Nr., nombre, grupo (g3) o #23…'
      : 'Nr., nombre o grupo (g3)…';
  const help = noGroups
    ? 'Un número solo (23) busca el jugador con Nr. 23 y el partido 23. Para uno solo: nr 23 (jugador) o #23 (partido). También nombre o liga.'
    : byMatchId
      ? 'Un número solo (23) busca el grupo 23, el jugador con Nr. 23 y el partido 23. Para uno solo: g23 (grupo), nr 23 (jugador) o #23 (partido). También nombre o liga.'
      : 'Nr. del jugador (12), nombre o liga, o grupo (g3). Un número solo busca el grupo y el Nr.';
  return (
    <div className="flex justify-end">
      <label className={`relative block w-full ${byMatchId || noGroups ? 'sm:w-80' : 'sm:w-72'}`}>
        <span className="sr-only">Buscar por Nr. o nombre del jugador, o por grupo</span>
        {/* z-10: the box's blur paints it as a layer, and it would cover the icon. */}
        <Search
          className="pointer-events-none absolute top-1/2 left-4 z-10 size-4 -translate-y-1/2 text-neutral-500"
          aria-hidden="true"
        />
        <input
          type="search"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(event) => {
            onQueryChange(event.target.value);
          }}
          placeholder={placeholder}
          title={help}
          className="h-11 w-full rounded-full border border-white/10 bg-neutral-900/80 pr-10 pl-10 backdrop-blur-md text-sm text-neutral-100 placeholder:text-neutral-500 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30 focus:outline-none"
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
