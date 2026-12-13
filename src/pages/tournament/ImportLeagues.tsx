import { ChevronDown, CornerDownRight } from 'lucide-react';
import { useState } from 'react';
import type { FileLeague } from '../../api/types.ts';

/** A league name to compare, as the server does: lowercase, without accents nor extra spaces. */
function leagueKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('es')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * «Ligas del archivo» in the import: clubs write the same league in several ways ("El Carmen de
 * Viboral", "Carmen de viboral", "CARMEN"), and each would count as its own (the draw keeps the
 * players of a league apart). For each league the organizer can say which one it really is
 * (another of the file, or one already registered). The ones whose names look alike come first,
 * next to each other; the rest, on demand.
 */
export function ImportLeagues({
  leagues,
  registered,
  disabled,
  onChange,
}: {
  leagues: FileLeague[];
  /** Leagues of the registered players that aren't in the file. */
  registered: string[];
  disabled: boolean;
  /** `target` null: it stays a league of its own. */
  onChange: (league: string, target: string | null) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  // Who joins each league, by its key.
  const joined = new Map<string, string[]>();
  for (const league of leagues) {
    if (league.target === null) continue;
    const key = leagueKey(league.target);
    joined.set(key, [...(joined.get(key) ?? []), league.name]);
  }
  const relevant = (league: FileLeague) =>
    league.similar.length > 0 || league.target !== null || joined.has(leagueKey(league.name));
  const alike = leagues.filter(relevant);
  const rest = leagues.filter((league) => !relevant(league));
  const shown = showAll ? leagues : alike;
  const remaining = leagues.filter((league) => league.target === null).length;
  const allNames = [...leagues.map((league) => league.name), ...registered];

  if (leagues.length < 2 && registered.length === 0) return null;
  return (
    <fieldset className="rounded-xl border border-primary-500/30 bg-primary-500/5 px-4 py-3">
      <legend className="px-1 font-display text-sm font-medium text-neutral-200">
        Ligas del archivo
      </legend>
      <p className="text-xs text-neutral-400">
        Si una liga viene escrita de varias formas, elige a cuál pertenece: así cuenta como una sola
        (el sorteo separa a los de la misma liga).{' '}
        <span className="text-neutral-300">
          {leagues.length} en el archivo · quedan {remaining}
        </span>
      </p>
      {shown.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2">
          {shown.map((league) => {
            const key = leagueKey(league.name);
            const id = `import-league-${key}`;
            const targetKey = league.target === null ? '' : leagueKey(league.target);
            // Those joining this one can't be its league too (it would go round in circles).
            const joining = new Set((joined.get(key) ?? []).map(leagueKey));
            const allowed = (name: string) =>
              leagueKey(name) !== key && !joining.has(leagueKey(name));
            const similar = league.similar.filter(allowed);
            const similarKeys = new Set(similar.map(leagueKey));
            const others = allNames.filter(
              (name) => allowed(name) && !similarKeys.has(leagueKey(name)),
            );
            const value = [...similar, ...others].find((name) => leagueKey(name) === targetKey);
            const gets = joined.get(key) ?? [];
            return (
              <li key={key} className="grid items-start gap-2 sm:grid-cols-[1fr_15rem]">
                <div className="text-sm">
                  <label
                    htmlFor={id}
                    className={league.target === null ? 'text-neutral-200' : 'text-neutral-500'}
                  >
                    <strong className="font-medium">{league.name}</strong>{' '}
                    <span className="text-neutral-500">
                      ({league.count} {league.count === 1 ? 'jugador' : 'jugadores'})
                    </span>
                  </label>
                  {gets.length > 0 && (
                    <p className="mt-0.5 flex items-start gap-1 text-xs text-secondary-300">
                      <CornerDownRight className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                      Se le unen: {gets.join(', ')}
                    </p>
                  )}
                </div>
                <select
                  id={id}
                  value={value ?? ''}
                  disabled={disabled}
                  onChange={(event) => {
                    onChange(league.name, event.target.value || null);
                  }}
                  className={`h-9 w-full rounded-lg border bg-neutral-850 px-2 text-sm text-neutral-100 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30 focus:outline-none ${
                    league.target === null ? 'border-neutral-700' : 'border-secondary-500/60'
                  }`}
                >
                  <option value="">Es una liga aparte</option>
                  {similar.length > 0 && (
                    <optgroup label="Se parecen">
                      {similar.map((name) => (
                        <option key={name} value={name}>
                          Es {name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label="Otras ligas">
                    {others.map((name) => (
                      <option key={name} value={name}>
                        Es {name}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </li>
            );
          })}
        </ul>
      )}
      {rest.length > 0 && (
        <button
          type="button"
          aria-expanded={showAll}
          onClick={() => {
            setShowAll(!showAll);
          }}
          className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary-300 hover:underline"
        >
          <ChevronDown
            className={`size-3.5 transition-transform ${showAll ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
          {showAll
            ? 'Ver solo las que se parecen'
            : `Ver todas las ligas (${String(leagues.length)})`}
        </button>
      )}
    </fieldset>
  );
}
