import {
  CalendarClock,
  ChevronLeft,
  House,
  LayoutGrid,
  Link2Off,
  Network,
  Radio,
  RotateCw,
} from 'lucide-react';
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
import { datesText } from '../../features/portal/format.ts';
import {
  CourtRally,
  LiveMark,
  PortalEmpty,
  PortalLoading,
  PortalPhoto,
} from '../../features/portal/PortalParts.tsx';
import { usePortalPage } from '../../features/portal/usePortalPage.ts';
import { PortalTopBar } from '../../features/portal/PortalTopBar.tsx';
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
      className={`inline-flex items-center gap-1 text-sm underline-offset-4 hover:underline ${
        inverse ? 'text-white/85 hover:text-white' : 'text-court-blue'
      }`}
    >
      <ChevronLeft className="size-4" aria-hidden="true" />
      Todos los torneos
    </Link>
  );
}

/**
 * A tournament's public page (its QR goes straight here): its name, when and where, whether
 * a table is playing, and its tabs (Inicio, En vivo, Grupos, Llaves, Horario: at the top on a computer,
 * at the bottom on a phone, where the thumb is). The competition chosen goes with every tab.
 * The header shows a photo of the sport; in tenis de mesa a ball crosses it when it opens.
 */
export function PortalLayout() {
  const { code = '' } = useParams();
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const state = usePortalData(code);
  // «Volver», opened straight: from a table, a match or a player to the tournament; from the
  // tournament to the list of tournaments.
  const inner = /\/(mesa|partido|jugador)\//.test(pathname);
  const back = inner ? publicPath(code) : PUBLIC_HOME;
  usePortalPage(
    state.status === 'ready' ? `${state.portal.data.name} · Resultados` : 'Resultados en vivo',
  );

  if (state.status !== 'ready') {
    return (
      <div className="min-h-svh bg-court-bg text-court-ink">
        <div className="bg-court-blue pb-3">
          <PortalTopBar fallback={PUBLIC_HOME} />
        </div>
        <div className="mx-auto max-w-3xl px-4 py-6">
          <BackToList />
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
                  className="rounded-full bg-court-blue px-4 py-2 text-sm font-semibold text-white hover:bg-court-deep"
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
  const meta = [
    data.settings.sport,
    datesText(data.settings.startDate, data.settings.endDate),
    data.settings.location || null,
  ].filter((part): part is string => Boolean(part));
  const tableTennis = data.settings.sport.toLocaleLowerCase('es').includes('mesa');
  const competition = params.get('c');
  const target = (tab: string) => ({
    pathname: tab === '' ? publicPath(code) : `${publicPath(code)}/${tab}`,
    search: competition ? `?c=${encodeURIComponent(competition)}` : '',
  });

  return (
    <div className="min-h-svh bg-court-bg text-court-ink">
      <header className="relative isolate overflow-hidden text-white">
        <PortalPhoto src={sportPhotoFor(data.settings.sport, code)} />
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-linear-to-b from-court-deep/60 via-court-blue/50 to-court-blue/90"
        />
        <PortalTopBar fallback={back} />
        <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-6">
          <BackToList inverse />
        </div>
        <div className="mx-auto max-w-6xl px-4 pt-2 pb-4 sm:px-6 md:pb-0">
          {/* The table's white edge line around the tournament's name. */}
          <div className="relative overflow-hidden rounded-2xl px-4 py-4 ring-2 ring-white/80 ring-inset sm:px-6 sm:py-5">
            {tableTennis && <CourtRally />}
            <div className="relative">
              <p className="text-xs text-white/85 sm:text-sm">{meta.join(' · ')}</p>
              <h1 className="mt-1 font-poster text-3xl leading-[0.95] tracking-wide uppercase sm:text-5xl">
                {data.name}
              </h1>
              {playing > 0 && (
                <div className="mt-3">
                  <LiveMark
                    inverse
                    text={`${String(playing)} ${playing === 1 ? 'mesa' : 'mesas'} en juego`}
                  />
                </div>
              )}
            </div>
          </div>
          <nav aria-label="Secciones del torneo" className="mt-4 hidden gap-1 md:flex">
            {TABS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={label}
                to={target(to)}
                end={to === ''}
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-t-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                    isActive ? 'bg-court-bg text-court-blue' : 'text-white/85 hover:bg-white/10'
                  }`
                }
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      {/* A page opened starts at its top; going back returns to where it was left. */}
      <ScrollRestoration />
      <main className="mx-auto max-w-6xl px-4 py-6 pb-28 sm:px-6 md:pb-12">
        <Outlet context={portal} />
        <p className="mt-10 text-center text-xs text-court-muted">
          Se actualiza solo · {timeFormat.format(portal.updatedAt)}
        </p>
      </main>

      <nav
        aria-label="Secciones del torneo"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-court-line bg-court-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {TABS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={label}
            to={target(to)}
            end={to === ''}
            className={({ isActive }) =>
              `relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold ${
                isActive ? 'text-court-blue' : 'text-court-muted'
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-court-blue" />
                )}
                <Icon className="size-5" aria-hidden="true" />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
