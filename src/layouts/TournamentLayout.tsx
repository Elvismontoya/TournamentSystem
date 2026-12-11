import {
  CalendarClock,
  CalendarDays,
  ChevronRight,
  Lock,
  LogIn,
  RotateCw,
  ServerCrash,
  TriangleAlert,
  X,
  LayoutDashboard,
  ListOrdered,
  MapPin,
  Medal,
  Network,
  Settings,
  Table2,
  Users,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import { TEAM_MODALITY, type PlayedModality } from '../api/types.ts';
import { Fragment, useEffect, useRef } from 'react';
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useMatch,
  useOutletContext,
  useParams,
} from 'react-router-dom';
import { Badge } from '../components/ui/Badge.tsx';
import { SegmentedIndicator } from '../components/ui/SegmentedIndicator.tsx';
import { ButtonLink } from '../components/ui/ButtonLink.tsx';
import { useAuth } from '../features/auth/authContext.ts';
import type { AppLayoutContext } from './AppLayout.tsx';
import { PhotoBanner } from '../components/ui/PhotoBanner.tsx';
import { sportPhoto } from '../components/ui/photos.ts';
import { Button } from '../components/ui/Button.tsx';
import { EmptyState } from '../components/ui/EmptyState.tsx';
import { Skeleton } from '../components/ui/Skeleton.tsx';
import { MATCH_PHASE_LABEL, matchPhasesOf } from '../features/matches/matchPhases.ts';
import { ChampionCelebrationHost } from '../features/knockout/ChampionCelebration.tsx';
import { CompetitionPicker } from '../features/tournament/CompetitionPicker.tsx';
import { STATUS_LABEL, tournamentStatus } from '../features/tournament/progress.ts';
import { dateRangeText } from '../features/tournament/settingsText.ts';
import { useTournament } from '../features/tournament/useTournament.ts';

// The dashboard works for any sport. Everything comes from the API (TournamentSystem-backend);
// the header details are the ones saved in Configuración.

const SECTIONS: { to: string; label: string; icon: LucideIcon }[] = [
  { to: '.', label: 'Resumen', icon: LayoutDashboard },
  { to: 'programacion', label: 'Programación', icon: CalendarClock },
  { to: 'participantes', label: 'Participantes', icon: Users },
  { to: 'grupos', label: 'Grupos', icon: ListOrdered },
  { to: 'partidos', label: 'Partidos', icon: CalendarDays },
  { to: 'llaves', label: 'Sortear llaves', icon: Network },
  { to: 'clasificacion', label: 'Clasificación', icon: Medal },
  { to: 'configuracion', label: 'Configuración', icon: Settings },
];

/**
 * The sections, as the competition shown plays: doubles have no groups, so "Grupos" is where
 * their pairs are formed ("Parejas"; "Partidos" only has Llaves); teams are formed in their
 * own section ("Equipos", before Grupos). The summary is the whole tournament's: the usual
 * names there.
 */
function sectionsFor(modality: PlayedModality, onSummary: boolean) {
  if (onSummary || modality === 'Individual') return SECTIONS;
  if (modality === TEAM_MODALITY) {
    return SECTIONS.flatMap((section) =>
      section.to === 'grupos'
        ? [{ to: 'equipos', label: 'Equipos', icon: UsersRound }, section]
        : [section],
    );
  }
  return SECTIONS.map((section) =>
    section.to === 'grupos' ? { ...section, label: 'Parejas', icon: UsersRound } : section,
  );
}

const STATUS_TONE = {
  draft: 'neutral',
  registration: 'primary',
  playing: 'secondary',
  finished: 'tertiary',
} as const;

/**
 * Tab changes crossfade the section's content with a view transition (see index.css). Where the
 * browser has none, the content enters with animate-enter instead, as before.
 */
const VIEW_TRANSITIONS = 'startViewTransition' in document;

/**
 * The tournament's page while it loads (the session check, then the tournament): its shape in
 * grey blocks (the banner, the competition's menus, the sections and some content), so the page
 * doesn't jump when it arrives.
 */
function TournamentSkeleton() {
  return (
    <div role="status" className="page-container py-6 sm:py-8">
      <span className="sr-only">Cargando torneo…</span>
      <div aria-hidden="true">
        <Skeleton rounded="rounded-3xl" className="h-32 sm:h-36" />
        <div className="mt-6 flex gap-2">
          <Skeleton rounded="rounded-full" className="h-10 w-44" />
          <Skeleton rounded="rounded-full" className="h-10 w-36" />
        </div>
        <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:gap-8 2xl:gap-12">
          <div className="flex gap-1.5 overflow-hidden border-b border-white/10 pb-3 lg:w-48 lg:shrink-0 lg:flex-col lg:border-0 lg:p-0">
            {SECTIONS.map(({ to }) => (
              <Skeleton key={to} rounded="rounded-full" className="h-10 w-28 shrink-0 lg:w-full" />
            ))}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <Skeleton className="h-7 w-56" />
            <div className="grid gap-4 sm:grid-cols-3">
              <Skeleton rounded="rounded-2xl" className="h-24" />
              <Skeleton rounded="rounded-2xl" className="h-24" />
              <Skeleton rounded="rounded-2xl" className="h-24" />
            </div>
            <Skeleton rounded="rounded-2xl" className="h-64" />
          </div>
        </div>
      </div>
    </div>
  );
}

function Meta({ icon: Icon, children }: { icon: LucideIcon; children: string }) {
  return (
    <span className="flex items-center gap-1.5 rounded-full border border-white/10 bg-neutral-950/50 px-2.5 py-1 backdrop-blur-md">
      <Icon className="size-3.5 text-secondary-400" aria-hidden="true" />
      {children}
    </span>
  );
}

/**
 * A tournament's pages are private: only its organizer, logged in, sees them. Without a
 * session they ask to log in; the server refuses anyone else (shown as the load error).
 */
export function TournamentLayout() {
  const { user, checking } = useAuth();
  const { openLogin } = useOutletContext<AppLayoutContext>();

  // While the session is checked the page already takes the tournament's shape.
  if (checking) return <TournamentSkeleton />;
  if (!user) {
    return (
      <div className="page-container py-16">
        <EmptyState
          icon={Lock}
          title="Torneo privado"
          text="Inicia sesión con la cuenta del organizador para ver este torneo."
        >
          <Button onClick={openLogin}>
            <LogIn className="size-4" aria-hidden="true" />
            Iniciar sesión
          </Button>
        </EmptyState>
      </div>
    );
  }
  // Keyed by account: another login loads the tournament again with its own session.
  return <TournamentPages key={user.id} />;
}

function TournamentPages() {
  const { slug = '' } = useParams();
  const { pathname } = useLocation();
  // Loaded once here and shared by every section (Outlet context).
  const state = useTournament(slug);
  // The summary is the whole tournament's: no competition to choose there.
  const onSummary = useMatch('/torneos/:slug') !== null;
  const onMatches = useMatch('/torneos/:slug/partidos/*') !== null;
  // On a phone the sections are a row that scrolls sideways: keep the current one in view.
  const sectionsRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const row = sectionsRef.current;
    const active = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!row || !active || row.scrollWidth <= row.clientWidth) return;
    row.scrollTo({
      left: active.offsetLeft - (row.clientWidth - active.offsetWidth) / 2,
      behavior: 'smooth',
    });
  }, [pathname, state.status]);

  if (state.status === 'loading') return <TournamentSkeleton />;

  if (state.status === 'error') {
    return (
      <div className="page-container py-16">
        <EmptyState icon={ServerCrash} title="No se pudo cargar el torneo" text={state.message}>
          <Button variant="soft" onClick={state.retry}>
            <RotateCw className="size-4" aria-hidden="true" />
            Reintentar
          </Button>
          <ButtonLink to="/mis-torneos" variant="outlined">
            Ir a mis torneos
          </ButtonLink>
        </EmptyState>
      </div>
    );
  }

  const { tournament } = state;
  const { name, settings } = tournament.view;
  const status = tournamentStatus(tournament.data);
  const details: [LucideIcon, string | null][] = [
    [Table2, settings.sport],
    [ListOrdered, settings.format],
    [CalendarDays, dateRangeText(settings)],
    [MapPin, settings.location],
  ];

  return (
    <div className="page-container py-6 sm:py-8">
      {/* The tournament's banner: its sport's photo, the name as a poster headline. */}
      <PhotoBanner src={sportPhoto(settings.sport)} compact>
        <nav
          aria-label="Ruta de navegación"
          className="flex items-center gap-1 text-[11px] font-semibold tracking-[0.18em] uppercase"
        >
          <Link to="/mis-torneos" className="text-neutral-400 hover:text-white">
            Mis torneos
          </Link>
          <ChevronRight className="size-3.5 text-neutral-600" aria-hidden="true" />
          <span aria-current="page" className="truncate text-neutral-200">
            {name}
          </span>
        </nav>
        {/* One slim row: the name and its state, then the details (they wrap when narrow). */}
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="font-poster text-[clamp(1.75rem,3.5vw,2.75rem)] leading-none tracking-tight text-white uppercase">
            {name}
          </h1>
          <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5 text-xs text-neutral-200">
          {details.map(
            ([icon, text]) =>
              text && (
                <Meta key={text} icon={icon}>
                  {text}
                </Meta>
              ),
          )}
        </div>
      </PhotoBanner>

      {/* Each category and division plays its own competition: every section shows the chosen
          one (but the summary, which is the whole tournament's). */}
      {!onSummary && <CompetitionPicker tournament={tournament} />}

      <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:gap-8 2xl:gap-12">
        <nav
          aria-label="Secciones del torneo"
          ref={sectionsRef}
          className="relative -mx-4 flex shrink-0 gap-1.5 overflow-x-auto border-b border-white/10 px-4 pb-3 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:sticky lg:top-24 lg:mx-0 lg:w-48 lg:flex-col lg:self-start lg:overflow-visible lg:border-0 lg:p-0 [&::-webkit-scrollbar]:hidden"
        >
          {/* The section shown: the blue pill slides to it (not to Partidos › Grupos/Llaves). */}
          <SegmentedIndicator
            active={pathname}
            selector=':scope > [aria-current="page"]'
            className="bg-primary-600 shadow-lg shadow-primary-600/30"
          />
          {/* Configuración is only for the organizer. */}
          {sectionsFor(tournament.view.competition.modality, onSummary)
            .filter(({ to }) => tournament.canEdit || to !== 'configuracion')
            .map(({ to, label, icon: Icon }) => (
              <Fragment key={to}>
                <NavLink
                  to={to}
                  end={to === '.'}
                  viewTransition
                  className={({ isActive }) =>
                    `relative flex shrink-0 items-center gap-3 rounded-full px-4 py-2.5 font-display text-xs font-semibold tracking-wider uppercase transition-colors ${
                      isActive
                        ? 'text-white'
                        : 'text-neutral-400 hover:bg-white/10 hover:text-white'
                    }`
                  }
                >
                  <Icon className="size-4.5 shrink-0" aria-hidden="true" />
                  {label}
                </NavLink>
                {/* Partidos › Grupos and Partidos › Llaves (doubles: only Llaves). On a
                    computer, a tree hanging from Partidos: a guide line under its icon, the
                    phase shown marked on it. On a phone, small pills, only while in Partidos. */}
                {to === 'partidos' && !onSummary && (
                  <div
                    role="group"
                    aria-label="Fases de partidos"
                    className={`${onMatches ? 'flex' : 'hidden lg:flex'} shrink-0 gap-1 lg:-mt-0.5 lg:mb-1 lg:ml-[25px] lg:flex-col lg:gap-0.5 lg:border-l lg:border-white/10 lg:pl-3`}
                  >
                    {matchPhasesOf(tournament.view).map((phase) => (
                      <NavLink
                        key={phase}
                        to={`partidos/${phase}`}
                        viewTransition
                        className={({ isActive }) =>
                          `relative flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 font-display text-[11px] font-semibold tracking-wider uppercase transition-colors lg:rounded-lg lg:before:absolute lg:before:top-1/2 lg:before:-left-[13.5px] lg:before:h-4 lg:before:w-0.5 lg:before:-translate-y-1/2 lg:before:rounded-full lg:before:transition-colors ${
                            isActive
                              ? 'bg-primary-500/20 text-primary-200 lg:bg-white/5 lg:text-white lg:before:bg-primary-400'
                              : 'text-neutral-500 hover:bg-white/10 hover:text-white lg:before:bg-transparent'
                          }`
                        }
                      >
                        <span
                          className="size-1.5 rounded-full bg-current lg:hidden"
                          aria-hidden="true"
                        />
                        {MATCH_PHASE_LABEL[phase]}
                      </NavLink>
                    ))}
                  </div>
                )}
              </Fragment>
            ))}
        </nav>

        <div className="min-w-0 flex-1">
          {tournament.actionError && (
            <p
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
            >
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span className="flex-1">{tournament.actionError}</span>
              <button
                type="button"
                onClick={tournament.dismissActionError}
                aria-label="Cerrar aviso"
                className="rounded p-0.5 text-red-300 hover:bg-red-500/20"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </p>
          )}
          {/* The content enters once when the competition changes. A tab change crossfades it
              with a view transition (its own name, so only it fades); without view
              transitions it enters again instead. */}
          <div
            key={
              VIEW_TRANSITIONS
                ? tournament.view.category
                : `${pathname}|${tournament.view.category}`
            }
            className="animate-enter [view-transition-name:tournament-content]"
          >
            <Outlet context={tournament} />
          </div>
          {/* Each competition (category + division) celebrates its champion when its final is
              played, whichever section is open. */}
          <ChampionCelebrationHost
            competition={tournament.view.category}
            label={[
              tournament.view.competition.modality,
              tournament.view.competition.category,
              tournament.view.competition.division,
            ].join(' · ')}
            champion={tournament.view.champion}
          />
        </div>
      </div>
    </div>
  );
}
