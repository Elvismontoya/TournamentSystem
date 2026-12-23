import {
  CalendarClock,
  CalendarDays,
  MapPin,
  Trophy,
  type LucideIcon,
  ChevronLeft,
  House,
  LayoutGrid,
  Link2Off,
  Network,
  Radio,
  RotateCw,
} from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  Link,
  NavLink,
  Outlet,
  ScrollRestoration,
  useLocation,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { PUBLIC_HOME, publicPath } from '../../api/public.ts';
import { sportPhotoFor } from '../../components/ui/photos.ts';
import { transitionName } from '../../features/navigation/viewTransition.ts';
import { datesText } from '../../features/portal/format.ts';
import { listedTournament } from '../../features/portal/portalCache.ts';
import {
  CourtRally,
  LiveMark,
  PortalEmpty,
  PortalLoading,
  PortalPhoto,
} from '../../features/portal/PortalParts.tsx';
import { PlayerFinder, PlayerSearch } from '../../features/portal/PlayerFinder.tsx';
import { usePortalPage } from '../../features/portal/usePortalPage.ts';
import { PortalTopBar } from '../../features/portal/PortalTopBar.tsx';
import { BackButton } from '../../components/ui/BackButton.tsx';
import { SITE_NAME } from '../../constants/legal.ts';
import { SegmentedIndicator } from '../../components/ui/SegmentedIndicator.tsx';
import { usePortalData } from '../../features/portal/usePortal.ts';

/** The tabs of a tournament's page. */
const TABS = [
  { to: '', label: 'Inicio', icon: House },
  { to: 'en-vivo', label: 'En vivo', icon: Radio },
  { to: 'grupos', label: 'Grupos', icon: LayoutGrid },
  { to: 'llaves', label: 'Llaves', icon: Network },
  { to: 'horario', label: 'Programación', icon: CalendarClock },
] as const;

const timeFormat = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit' });

/** Whether the element has scrolled up out of sight (above the screen's top edge). */
function useScrolledPast(ref: RefObject<HTMLElement | null>, enabled: boolean): boolean {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!enabled || !element) return;
    const observer = new IntersectionObserver(([entry]) => {
      setPast(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [ref, enabled]);
  return enabled && past;
}

/**
 * Back to the list of every public tournament. `compact`: a round button in the slim header
 * (only the arrow on a phone, its words from a tablet up).
 */
function BackToList({
  inverse = false,
  compact = false,
}: {
  inverse?: boolean;
  compact?: boolean;
}) {
  if (compact) {
    return (
      <Link
        to={PUBLIC_HOME}
        viewTransition
        aria-label="Todos los torneos"
        className="inline-flex size-9 shrink-0 items-center justify-center gap-1 rounded-full text-sm font-medium text-court-ink ring-1 ring-court-line transition-colors hover:bg-court-blue/15 hover:ring-court-accent/40 active:scale-[0.97] sm:w-auto sm:pr-3.5 sm:pl-2.5"
      >
        <ChevronLeft className="size-5 sm:size-4" aria-hidden="true" />
        <span className="hidden sm:inline">Todos los torneos</span>
      </Link>
    );
  }
  return (
    <Link
      to={PUBLIC_HOME}
      viewTransition
      className={`inline-flex items-center gap-1 text-sm underline-offset-4 hover:underline ${
        inverse ? 'text-white/85 hover:text-white' : 'text-court-accent'
      }`}
    >
      <ChevronLeft className="size-4" aria-hidden="true" />
      Todos los torneos
    </Link>
  );
}

/**
 * A tournament's header: the sport's photo darkened into the page, when and where, whether a
 * table is playing, and the name over the table's white line (in tenis de mesa a ball crosses
 * it). It carries the name its card in the list carries, so the card grows into it (index.css,
 * portal-hero). Also drawn while the tournament loads, with what the list said of it. Only
 * Inicio shows all of it: the other pages get a slim bar of one line (the way back and the
 * name), so their own content starts near the top on a phone.
 */
function PortalHeader({
  code,
  name,
  sport,
  dates,
  location,
  playing,
  home,
  inner,
  aside,
}: {
  code: string;
  name: string;
  sport: string;
  dates: string | null;
  location: string;
  playing: number;
  /** Inicio: the whole header, with `aside` (the player finder) beside the name. */
  home: boolean;
  /**
   * A table, a match or a player: its way back is «Volver» (where the person came from; opened
   * straight, the tournament). Elsewhere it is «Todos los torneos».
   */
  inner: boolean;
  aside?: ReactNode;
}) {
  if (!home) {
    return (
      <header
        style={{ viewTransitionName: transitionName('torneo', code) }}
        className="portal-hero relative isolate border-b border-court-line bg-court-surface text-court-ink"
      >
        <div className="mx-auto flex max-w-[90rem] items-center gap-3 px-4 py-2.5 sm:gap-4 sm:px-6 lg:px-10">
          {inner ? (
            <BackButton fallback={publicPath(code)} tone="inverse" className="shrink-0" />
          ) : (
            <BackToList compact />
          )}
          <h1 className="min-w-0 flex-1 truncate font-poster text-2xl leading-tight tracking-tight uppercase sm:text-[1.75rem]">
            {name}
          </h1>
          {playing > 0 && (
            <span className="hidden shrink-0 sm:block">
              <LiveMark text={`${String(playing)} ${playing === 1 ? 'mesa' : 'mesas'} en juego`} />
            </span>
          )}
          <Link
            to="/"
            className="hidden shrink-0 items-center gap-2 text-sm font-semibold text-court-muted transition-colors hover:text-court-ink lg:flex"
          >
            <span className="size-3 rounded-full bg-court-ball" aria-hidden="true" />
            {SITE_NAME}
          </Link>
        </div>
      </header>
    );
  }
  const meta = [
    { icon: Trophy, text: sport },
    dates && { icon: CalendarDays, text: dates },
    location && { icon: MapPin, text: location },
  ].filter((part) => Boolean(part)) as { icon: LucideIcon; text: string }[];
  const tableTennis = sport.toLocaleLowerCase('es').includes('mesa');
  return (
    <header
      style={{ viewTransitionName: transitionName('torneo', code) }}
      className="portal-hero relative isolate overflow-hidden text-white"
    >
      <PortalPhoto src={sportPhotoFor(sport, code)} />
      {/* Dark over the photo, melting into the page at the bottom; a glow of the brand's
          blue behind the name. */}
      <span
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-linear-to-b from-court-bg/75 via-court-bg/60 to-court-bg"
      />
      <span
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_left,rgb(47_91_255/0.3),transparent_55%)]"
      />
      <PortalTopBar />
      <div className="mx-auto max-w-[90rem] px-4 pt-3 sm:px-6 lg:px-10">
        <BackToList inverse />
      </div>
      <div className="mx-auto max-w-[90rem] px-4 pt-5 pb-8 sm:px-6 lg:px-10 sm:pt-8 sm:pb-10">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-end lg:gap-10">
          {/* The name stands on the table's white edge line; in tenis de mesa the ball
              crosses the page bouncing on it. */}
          <div className="relative overflow-hidden border-b-2 border-white/70 pb-4">
            {tableTennis && <CourtRally />}
            <ul className="relative flex flex-wrap gap-2 text-xs font-semibold">
              {meta.map(({ icon: Icon, text }) => (
                <li
                  key={text}
                  className="flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-white/90 ring-1 ring-white/15 backdrop-blur-md"
                >
                  <Icon className="size-3.5" aria-hidden="true" />
                  {text}
                </li>
              ))}
              {playing > 0 && (
                <li>
                  <LiveMark
                    text={`${String(playing)} ${playing === 1 ? 'mesa' : 'mesas'} en juego`}
                  />
                </li>
              )}
            </ul>
            <h1 className="relative mt-4 font-poster text-[clamp(2.25rem,5vw,3.75rem)] leading-[0.92] tracking-tight text-balance break-words uppercase">
              {name}
            </h1>
          </div>
          {aside}
        </div>
      </div>
    </header>
  );
}

/**
 * A tournament's public page (its QR goes straight here): its name, when and where, whether
 * a table is playing, and its tabs (Inicio, En vivo, Grupos, Llaves, Programación: at the top on a computer,
 * at the bottom on a phone, where the thumb is). The competition chosen goes with every tab.
 * The header shows a photo of the sport; in tenis de mesa a ball crosses it when it opens. On
 * Inicio it also holds the player finder.
 */
export function PortalLayout() {
  const { code = '' } = useParams();
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const state = usePortalData(code);
  // A table, a match or a player: «Volver» (to the tournament when opened straight).
  const inner = /\/(mesa|partido|jugador)\//.test(pathname);
  // Inicio: «¿Dónde juegas?» beside the name (under it on a phone).
  const home = pathname.replace(/\/$/, '') === publicPath(code);
  usePortalPage(
    state.status === 'ready' ? `${state.portal.data.name} · Resultados` : 'Resultados en vivo',
  );
  const ready = state.status === 'ready';
  // The player search, the page's most used tool, is always at hand: on Inicio big in the
  // header and, once that one has scrolled away, slim at the top; on every other page slim at
  // the top from the start (on a computer, in the tabs' bar).
  const heroFinder = useRef<HTMLDivElement>(null);
  const heroGone = useScrolledPast(heroFinder, ready && home);
  const searchShown = !home || heroGone;
  // What stays on top (the search on a phone, the tabs on a computer): its height is
  // --portal-top, where the pages' own bars (a competition's chips, the days) stay under it.
  const page = useRef<HTMLDivElement>(null);
  const topBar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const bar = topBar.current;
    const root = page.current;
    if (!bar || !root) return;
    const observer = new ResizeObserver(() => {
      root.style.setProperty('--portal-top', `${String(bar.offsetHeight)}px`);
    });
    observer.observe(bar);
    return () => {
      observer.disconnect();
    };
  }, [ready, home]);

  if (state.status !== 'ready') {
    // Coming from the list, its card already said what the tournament is: its header shows
    // at once (and the card grows into it); opened straight (a QR), a plain dark bar.
    const listed = state.status === 'loading' ? listedTournament(code) : null;
    return (
      <div className="min-h-svh bg-court-bg text-court-ink">
        {listed ? (
          <PortalHeader
            code={code}
            name={listed.name}
            sport={listed.sport}
            dates={datesText(listed.startDate, listed.endDate)}
            location={listed.location}
            playing={listed.onAir}
            home={home}
            inner={inner}
          />
        ) : (
          <div className="pb-3">
            <PortalTopBar />
          </div>
        )}
        <div className="mx-auto max-w-3xl px-4 py-6">
          {!listed && <BackToList />}
          <div className="mt-8">
            {state.status === 'loading' && <PortalLoading label="Cargando el torneo…" />}
            {state.status === 'gone' && (
              <PortalEmpty
                icon={Link2Off}
                title="Este torneo no está disponible"
                text={state.message}
              />
            )}
            {state.status === 'error' && (
              <PortalEmpty icon={RotateCw} title="No se pudo cargar el torneo" text={state.message}>
                <button
                  type="button"
                  onClick={state.retry}
                  className="rounded-full bg-linear-to-b from-court-blue to-court-deep px-4 py-2 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.2),0_6px_18px_-6px_rgb(47_91_255/0.6)] transition hover:brightness-110 active:scale-[0.97]"
                >
                  Reintentar
                </button>
              </PortalEmpty>
            )}
          </div>
        </div>
      </div>
    );
  }

  const { portal } = state;
  const { data, boards } = portal;
  const playing = boards.filter((board) => board.current && !board.current.state.finished).length;
  const dates = datesText(data.settings.startDate, data.settings.endDate);
  const competition = params.get('c');
  const target = (tab: string) => ({
    pathname: tab === '' ? publicPath(code) : `${publicPath(code)}/${tab}`,
    search: competition ? `?c=${encodeURIComponent(competition)}` : '',
  });

  return (
    <div
      ref={page}
      style={{ '--portal-top': '0px' } as CSSProperties}
      className="min-h-svh bg-court-bg text-court-ink"
    >
      <PortalHeader
        code={code}
        name={data.name}
        sport={data.settings.sport}
        dates={dates}
        location={data.settings.location}
        playing={playing}
        home={home}
        inner={inner}
        aside={
          home && (
            <div ref={heroFinder}>
              <PlayerFinder code={code} players={data.players} />
            </div>
          )
        }
      />

      {/* On a phone, Inicio: the slim search comes down from the top once the big one in the
          header has scrolled away (over the page, so nothing below it moves). */}
      {home && (
        <div
          inert={!heroGone}
          className={`fixed inset-x-0 top-0 z-30 bg-court-bg/90 px-4 py-2 shadow-[0_1px_0_var(--color-court-line)] backdrop-blur-xl transition-[translate,opacity] duration-300 ease-(--ease-out-soft) motion-reduce:transition-opacity md:hidden ${
            heroGone ? '' : 'pointer-events-none -translate-y-full opacity-0'
          }`}
        >
          <PlayerSearch code={code} players={data.players} />
        </div>
      )}

      {/* What stays at the top while the page scrolls: on a phone the search (every page but
          Inicio); on a computer the tabs, with the search at their right. */}
      <div
        ref={topBar}
        className={`edge-fade sticky top-0 z-20 bg-court-bg/85 [--edge:rgb(6_10_20/0.85)] backdrop-blur-xl ${home ? 'max-md:hidden' : ''}`}
      >
        {!home && (
          <div className="px-4 py-2 sm:px-6 md:hidden">
            <PlayerSearch code={code} players={data.players} />
          </div>
        )}
        <nav aria-label="Secciones del torneo" className="hidden md:block">
          <div className="relative mx-auto flex max-w-[90rem] items-center gap-1 px-4 sm:px-6 lg:px-10">
            {/* The tab shown: an orange line under it, sliding from one tab to the next. */}
            <SegmentedIndicator
              active={pathname}
              selector=':scope > [aria-current="page"]'
              className="rounded-none before:absolute before:inset-x-3 before:bottom-0 before:h-0.5 before:rounded-full before:bg-court-ball"
            />
            {TABS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={label}
                to={target(to)}
                end={to === ''}
                viewTransition
                className={({ isActive }) =>
                  `relative flex items-center gap-2 px-4 py-3.5 text-sm font-semibold transition-colors ${
                    isActive ? 'text-court-ink' : 'text-court-muted hover:text-court-ink'
                  }`
                }
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
                {to === 'en-vivo' && playing > 0 && <LiveCount count={playing} />}
              </NavLink>
            ))}
            {/* On Inicio it shows once the big one in the header has scrolled away (its room
              kept, so the tabs don't move). */}
            <div
              inert={!searchShown}
              className={`ml-auto max-w-72 min-w-0 flex-1 pl-3 transition-opacity duration-200 ${
                searchShown ? '' : 'pointer-events-none opacity-0'
              }`}
            >
              <PlayerSearch code={code} players={data.players} />
            </div>
          </div>
        </nav>
      </div>

      {/* A page opened starts at its top; going back returns to where it was left. */}
      <ScrollRestoration />
      <main className="mx-auto max-w-[90rem] px-4 py-6 pb-28 sm:px-6 lg:px-10 md:pb-12">
        <Outlet context={portal} />
        <p className="mt-10 flex items-center justify-center gap-2 text-center text-xs text-court-muted">
          <span className="live-blink size-1.5 rounded-full bg-court-win-text" aria-hidden="true" />
          Se actualiza solo · {timeFormat.format(portal.updatedAt)}
        </p>
      </main>

      <nav
        aria-label="Secciones del torneo"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-court-line bg-court-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
      >
        {/* The tab shown: an orange line on top, sliding from one tab to the next. */}
        <SegmentedIndicator
          active={pathname}
          selector=':scope > [aria-current="page"]'
          className="rounded-none before:absolute before:inset-x-6 before:top-0 before:h-0.5 before:rounded-full before:bg-court-ball"
        />
        {TABS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={label}
            to={target(to)}
            end={to === ''}
            viewTransition
            className={({ isActive }) =>
              `relative flex min-w-0 flex-col items-center gap-1 px-0.5 py-2.5 text-[11px] font-semibold tracking-[-0.01em] whitespace-nowrap active:bg-court-raise ${
                isActive ? 'text-court-ink' : 'text-court-muted'
              }`
            }
          >
            <span className="relative">
              <Icon className="size-5" aria-hidden="true" />
              {to === 'en-vivo' && playing > 0 && (
                <span className="absolute -top-1.5 -right-2.5">
                  <LiveCount count={playing} />
                </span>
              )}
            </span>
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

/** How many tables are playing, on the «En vivo» tab. */
function LiveCount({ count }: { count: number }) {
  return (
    <span className="grid h-5 min-w-5 place-items-center rounded-full bg-court-ball-deep px-1 text-xs leading-none font-bold text-white tabular-nums">
      {count}
    </span>
  );
}
