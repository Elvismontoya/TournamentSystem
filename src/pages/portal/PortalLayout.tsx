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
import type { ReactNode } from 'react';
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
import { PlayerFinder } from '../../features/portal/PlayerFinder.tsx';
import { usePortalPage } from '../../features/portal/usePortalPage.ts';
import { PortalTopBar } from '../../features/portal/PortalTopBar.tsx';
import { BackButton } from '../../components/ui/BackButton.tsx';
import { SegmentedIndicator } from '../../components/ui/SegmentedIndicator.tsx';
import { usePortalData } from '../../features/portal/usePortal.ts';

/** The tabs of a tournament's page. */
const TABS = [
  { to: '', label: 'Inicio', icon: House },
  { to: 'en-vivo', label: 'En vivo', icon: Radio },
  { to: 'grupos', label: 'Grupos', icon: LayoutGrid },
  { to: 'llaves', label: 'Llaves', icon: Network },
  { to: 'horario', label: 'Horario', icon: CalendarClock },
] as const;

const timeFormat = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit' });

/** Back to the list of every public tournament. */
function BackToList({ inverse = false }: { inverse?: boolean }) {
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
 * portal-hero). Also drawn while the tournament loads, with what the list said of it.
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
  /** Inicio: the name at its biggest, with `aside` beside it. */
  home: boolean;
  /**
   * A table, a match or a player: its way back is «Volver» (where the person came from; opened
   * straight, the tournament). Elsewhere it is «Todos los torneos».
   */
  inner: boolean;
  aside?: ReactNode;
}) {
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
      {/* One way back: to the tournament from inside it, else to the list. */}
      <div className="mx-auto max-w-6xl px-4 pt-3 sm:px-6">
        {inner ? <BackButton fallback={publicPath(code)} tone="inverse" /> : <BackToList inverse />}
      </div>
      <div className="mx-auto max-w-6xl px-4 pt-5 pb-8 sm:px-6 sm:pt-8 sm:pb-10">
        <div
          className={`grid gap-6 ${home ? 'lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-end lg:gap-10' : ''}`}
        >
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
            <h1
              className={`relative mt-4 font-poster leading-[0.92] tracking-tight text-balance break-words uppercase ${
                home ? 'text-[clamp(2.75rem,7vw,5.5rem)]' : 'text-[clamp(2.25rem,5vw,3.75rem)]'
              }`}
            >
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
 * a table is playing, and its tabs (Inicio, En vivo, Grupos, Llaves, Horario: at the top on a computer,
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
  // Inicio: the name at its biggest, and «¿Dónde juegas?» beside it (under it on a phone).
  const home = pathname.replace(/\/$/, '') === publicPath(code);
  usePortalPage(
    state.status === 'ready' ? `${state.portal.data.name} · Resultados` : 'Resultados en vivo',
  );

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
    <div className="min-h-svh bg-court-bg text-court-ink">
      <PortalHeader
        code={code}
        name={data.name}
        sport={data.settings.sport}
        dates={dates}
        location={data.settings.location}
        playing={playing}
        home={home}
        inner={inner}
        aside={home && <PlayerFinder code={code} players={data.players} />}
      />

      {/* The tabs, on a computer: they stay at the top while the page scrolls. */}
      <nav
        aria-label="Secciones del torneo"
        className="edge-fade sticky top-0 z-20 hidden border-b border-court-line/60 bg-court-bg/85 [--edge:rgb(6_10_20/0.85)] backdrop-blur-xl md:block"
      >
        <div className="relative mx-auto flex max-w-6xl gap-1 px-4 sm:px-6">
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
        </div>
      </nav>

      {/* A page opened starts at its top; going back returns to where it was left. */}
      <ScrollRestoration />
      <main className="mx-auto max-w-6xl px-4 py-6 pb-28 sm:px-6 md:pb-12">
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
              `relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold active:bg-court-raise ${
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
    <span className="grid h-4 min-w-4 place-items-center rounded-full bg-court-ball-deep px-1 text-[10px] leading-none font-bold text-white tabular-nums">
      {count}
    </span>
  );
}
