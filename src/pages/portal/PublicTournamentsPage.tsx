import { CalendarDays, ChevronRight, MapPin, Search, Trophy, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ApiError } from '../../api/client.ts';
import { publicApi, publicPath, type PublicListing } from '../../api/public.ts';
import { photo, sportPhotoFor } from '../../components/ui/photos.ts';
import { SITE_NAME } from '../../constants/legal.ts';
import { datesText, searchKey } from '../../features/portal/format.ts';
import {
  LiveMark,
  PortalEmpty,
  PortalLoading,
  PortalPhoto,
  PortalSection,
} from '../../features/portal/PortalParts.tsx';
import { cachedListing, keepListing } from '../../features/portal/portalCache.ts';
import { PortalTopBar } from '../../features/portal/PortalTopBar.tsx';
import { transitionName } from '../../features/navigation/viewTransition.ts';
import { usePortalPage } from '../../features/portal/usePortalPage.ts';

/** The list is read again every minute (tables go on air, tournaments finish). */
const REFRESH_MS = 60_000;

/** Today in Colombia (YYYY-MM-DD): the tournaments' dates are local. */
const today = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());

type When = 'now' | 'upcoming' | 'past';

/** Playing now (a table on air, or today within its dates), still to come, or over. */
function whenOf(tournament: PublicListing, day: string): When {
  if (tournament.onAir > 0) return 'now';
  const last = tournament.endDate ?? tournament.startDate;
  if (tournament.finished || (last !== null && last < day)) return 'past';
  if (tournament.startDate !== null && tournament.startDate > day) return 'upcoming';
  return 'now';
}

const SECTIONS: { when: When; title: string }[] = [
  { when: 'now', title: 'En curso' },
  { when: 'upcoming', title: 'Próximos' },
  { when: 'past', title: 'Terminados' },
];

/**
 * One tournament of the list: a photo of its sport (grey once it is over), what it is, when and
 * where, and its categories. Opening it, the card grows into the tournament's header (a view
 * transition: both carry the same name), and going back to the list shrinks it into its card.
 */
function TournamentCard({ tournament, over }: { tournament: PublicListing; over: boolean }) {
  const dates = datesText(tournament.startDate, tournament.endDate);
  const shown = tournament.categories.slice(0, 5);
  const more = tournament.categories.length - shown.length;
  return (
    <Link
      to={publicPath(tournament.code)}
      viewTransition
      style={{ viewTransitionName: transitionName('torneo', tournament.code) }}
      className="portal-hero group flex flex-col overflow-hidden court-card rounded-2xl border transition-[border-color,box-shadow,translate] duration-200 hover:-translate-y-0.5 hover:border-court-blue/50 hover:shadow-[0_18px_40px_-20px_rgb(47_91_255/0.5)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-court-blue"
    >
      <div className="relative isolate flex h-28 items-end justify-between gap-2 overflow-hidden p-3">
        <PortalPhoto
          src={sportPhotoFor(tournament.sport, tournament.code)}
          faded={over}
          lazy
          zoom
        />
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-linear-to-t from-court-surface/80 via-court-surface/10 to-transparent"
        />
        <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-court-bg">
          {tournament.sport}
        </span>
        {tournament.onAir > 0 && (
          <LiveMark
            inverse
            text={`En vivo · ${String(tournament.onAir)} ${tournament.onAir === 1 ? 'mesa' : 'mesas'}`}
          />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5 pt-4">
        <h3 className="font-display text-lg leading-snug font-semibold text-court-ink">
          {tournament.name}
        </h3>
        <div className="flex flex-col gap-1 text-sm text-court-muted">
          {dates && (
            <span className="flex items-center gap-2">
              <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
              {dates}
            </span>
          )}
          {tournament.location && (
            <span className="flex items-center gap-2">
              <MapPin className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{tournament.location}</span>
            </span>
          )}
        </div>
        {shown.length > 0 && (
          <ul className="flex flex-wrap gap-1.5" aria-label="Categorías">
            {shown.map((category) => (
              <li
                key={category}
                className="rounded-md bg-court-bg px-2 py-0.5 text-xs text-court-ink"
              >
                {category}
              </li>
            ))}
            {more > 0 && <li className="px-1 py-0.5 text-xs text-court-muted">+{more}</li>}
          </ul>
        )}
        <div className="mt-auto flex items-center justify-between border-t border-court-line pt-3 text-sm">
          <span className="flex items-center gap-1.5 text-court-muted">
            <Users className="size-4" aria-hidden="true" />
            {tournament.registered} {tournament.registered === 1 ? 'participante' : 'participantes'}
          </span>
          <span className="flex items-center gap-0.5 font-medium text-court-accent">
            Ver torneo
            <ChevronRight
              className="size-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </div>
      </div>
    </Link>
  );
}

/**
 * The public list of tournaments (for players and spectators, without logging in): every
 * tournament its organizer made public, of every sport, found by its name or place, by sport,
 * and split in playing now, still to come and over. Each goes to its own page (where its QR
 * goes straight).
 */
export function PublicTournamentsPage() {
  usePortalPage(`Resultados en vivo · ${SITE_NAME}`);
  // The list as last read shows at once (coming back from a tournament), and is read again.
  const [list, setList] = useState<PublicListing[] | null>(cachedListing);
  const [error, setError] = useState<string | null>(null);
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const sport = params.get('deporte') ?? '';

  useEffect(() => {
    let active = true;
    const load = () => {
      publicApi.tournaments().then(
        (loaded) => {
          if (!active) return;
          keepListing(loaded);
          setList(loaded);
          setError(null);
        },
        (failure: unknown) => {
          if (active) {
            setError(failure instanceof ApiError ? failure.message : 'No se pudo cargar la lista.');
          }
        },
      );
    };
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const change = (key: 'q' | 'deporte', value: string) => {
    const next = new URLSearchParams(params);
    if (value === '') next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const sports = [...new Set((list ?? []).map((tournament) => tournament.sport))].toSorted();
  const words = searchKey(query);
  const found = (list ?? []).filter(
    (tournament) =>
      (sport === '' || tournament.sport === sport) &&
      (words === '' || searchKey(`${tournament.name} ${tournament.location}`).includes(words)),
  );
  const day = today();
  const byStart = (a: PublicListing, b: PublicListing) =>
    (a.startDate ?? '').localeCompare(b.startDate ?? '');

  return (
    <div className="min-h-svh bg-court-bg text-court-ink">
      <header className="relative isolate overflow-hidden text-white">
        <PortalPhoto src={photo('saque-tenis-de-mesa.jpg')} />
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-linear-to-r from-court-bg via-court-bg/80 to-court-bg/25"
        />
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_left,rgb(47_91_255/0.3),transparent_55%)]"
        />
        <PortalTopBar fallback="/" />
        <div className="mx-auto max-w-[90rem] px-4 pt-8 pb-10 sm:px-6 lg:px-10 sm:pt-12 sm:pb-14">
          <h1 className="font-poster text-[clamp(2.25rem,6vw,3.75rem)] leading-none tracking-tight uppercase">
            Resultados de torneos
          </h1>
          <p className="mt-3 max-w-xl text-base text-white/85">
            Grupos, llaves y partidos en vivo de cada torneo, sin registrarte. Busca el tuyo o
            escanea el QR del torneo.
          </p>
          <label className="mt-6 flex max-w-xl items-center gap-3 rounded-2xl bg-court-surface/85 px-4 py-3 text-court-ink shadow-[0_18px_40px_-16px_rgb(0_0_0/0.8)] ring-1 ring-white/10 backdrop-blur-xl focus-within:ring-4 focus-within:ring-court-ball/50">
            <Search className="size-5 shrink-0 text-court-muted" aria-hidden="true" />
            <span className="sr-only">Buscar torneo</span>
            <input
              type="search"
              value={query}
              onChange={(event) => {
                change('q', event.target.value);
              }}
              placeholder="Nombre del torneo o ciudad"
              className="min-w-0 flex-1 bg-transparent text-base outline-none [&::-webkit-search-cancel-button]:appearance-none placeholder:text-court-muted"
            />
            {query !== '' && (
              <button
                type="button"
                onClick={() => {
                  change('q', '');
                }}
                aria-label="Borrar la búsqueda"
                className="grid size-7 place-items-center rounded-full text-court-muted hover:bg-court-raise active:bg-court-raise"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </label>
          {sports.length > 1 && (
            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Deporte">
              {['', ...sports].map((name) => {
                const chosen = sport === name;
                return (
                  <button
                    key={name || 'todos'}
                    type="button"
                    aria-pressed={chosen}
                    onClick={() => {
                      change('deporte', name);
                    }}
                    className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition active:scale-[0.97] ${
                      chosen
                        ? 'bg-white text-court-bg'
                        : 'bg-white/10 text-white ring-1 ring-white/30 hover:bg-white/20'
                    }`}
                  >
                    {name || 'Todos los deportes'}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto flex max-w-[90rem] flex-col gap-10 px-4 py-8 sm:px-6 lg:px-10 sm:py-10">
        {error && !list && (
          <PortalEmpty icon={Trophy} title="No se pudo cargar la lista" text={error} />
        )}
        {!list && !error && <PortalLoading label="Cargando torneos…" />}
        {list && list.length === 0 && (
          <PortalEmpty
            icon={Trophy}
            title="Todavía no hay torneos públicos"
            text="Cuando una organización publique su torneo, aparecerá aquí."
          />
        )}
        {list && list.length > 0 && found.length === 0 && (
          <PortalEmpty
            icon={Search}
            title="Ningún torneo coincide"
            text={
              query
                ? `No encontramos «${query}». Prueba con otra palabra o con la ciudad.`
                : undefined
            }
          />
        )}
        {SECTIONS.map(({ when, title }) => {
          const here = found.filter((tournament) => whenOf(tournament, day) === when);
          if (here.length === 0) return null;
          // Coming soon first; over, the latest first.
          const sorted =
            when === 'past' ? here.toSorted((a, b) => byStart(b, a)) : here.toSorted(byStart);
          return (
            <PortalSection key={when} title={`${title} (${String(here.length)})`}>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                {sorted.map((tournament) => (
                  <TournamentCard
                    key={tournament.code}
                    tournament={tournament}
                    over={when === 'past'}
                  />
                ))}
              </div>
            </PortalSection>
          );
        })}
      </main>
    </div>
  );
}
