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
  Share2,
  Table2,
  Users,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import { TEAM_MODALITY, type PlayedModality } from '../api/types.ts';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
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
import { EmptyStatePhotoContext } from '../components/ui/emptyStatePhoto.ts';
import { Skeleton, SkeletonArea } from '../components/ui/Skeleton.tsx';
import { MATCH_PHASE_LABEL, matchPhasesOf } from '../features/matches/matchPhases.ts';
import { ChampionCelebrationHost } from '../features/knockout/ChampionCelebration.tsx';
import { CompetitionPicker } from '../features/tournament/CompetitionPicker.tsx';
import { STATUS_LABEL, tournamentStatus } from '../features/tournament/progress.ts';
import { dateRangeText } from '../features/tournament/settingsText.ts';
import { useTournament } from '../features/tournament/useTournament.ts';
import { SectionTabBar } from './SectionTabBar.tsx';
import { ToolbarDockContext, type ToolbarDock } from './toolbarDock.ts';
import { toolButtonClass } from '../components/ui/buttonStyles.ts';
import { ShareModal } from '../features/broadcast/ShareModal.tsx';

// The dashboard works for any sport. Everything comes from the API (TournamentSystem-backend);
// the header details are the ones saved in Configuración.

const SECTIONS: { to: string; label: string; icon: LucideIcon }[] = [
  { to: '.', label: 'Resumen', icon: LayoutDashboard },
  { to: 'participantes', label: 'Participantes', icon: Users },
  { to: 'programacion', label: 'Programación', icon: CalendarClock },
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
 * The tournament's page while it loads (the session check, then the tournament), in its own
 * shape: the banner (the way back, the name, its details), the competition band, the sections
 * and a section's title and content. When it arrives, everything is where it was waited for.
 */
function TournamentLoading() {
  return (
    <SkeletonArea label="Cargando torneo…">
      <div className="page-container pt-4 sm:pt-6">
        <div className="surface rounded-3xl border px-5 py-6 sm:px-8 sm:py-8">
          <Skeleton className="h-4 w-44" />
          <Skeleton className="mt-4 h-9 w-72 max-w-full sm:w-[28rem]" />
          <div className="mt-4 flex flex-wrap gap-5">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-20" />
          </div>
        </div>
      </div>
      <div className="page-container py-3">
        <Skeleton className="h-9 w-56" />
      </div>
      <div className="page-container pb-16">
        <div className="mt-8 flex flex-col gap-8 sm:mt-10 lg:flex-row lg:gap-10 2xl:gap-14">
          <div className="flex shrink-0 gap-1.5 overflow-hidden lg:w-48 lg:flex-col">
            {['a', 'b', 'c', 'd', 'e', 'f'].map((key) => (
              <Skeleton key={key} className="h-9 w-28 shrink-0 lg:w-full" />
            ))}
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <Skeleton className="h-10 w-64 max-w-full" />
            <Skeleton className="mt-3 h-4 w-96 max-w-full" />
            <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              <Skeleton className="h-44 rounded-3xl" />
              <Skeleton className="h-44 rounded-3xl" />
              <Skeleton className="hidden h-44 rounded-3xl xl:block" />
            </div>
          </div>
        </div>
      </div>
    </SkeletonArea>
  );
}

/** One detail of the tournament under its name: a quiet icon and the text (no chip). */
function Meta({ icon: Icon, children }: { icon: LucideIcon; children: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <Icon className="size-4 text-neutral-400" aria-hidden="true" />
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
  const { openLogin, openPlans } = useOutletContext<AppLayoutContext>();

  if (checking) return <TournamentLoading />;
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
  return <TournamentPages key={user.id} onSubscribe={openPlans} />;
}

function TournamentPages({ onSubscribe }: { onSubscribe: () => void }) {
  const { slug = '' } = useParams();
  const { pathname } = useLocation();
  // Loaded once here and shared by every section (Outlet context).
  const state = useTournament(slug);
  // The summary is the whole tournament's: no competition to choose there.
  const onSummary = useMatch('/torneos/:slug') !== null;
  const onMatches = useMatch('/torneos/:slug/partidos/*') !== null;
  // On a tablet the sections are a row that scrolls sideways: keep the current one in view (on a
  // phone they are on the bar at the bottom, SectionTabBar).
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
  // The competition picker stays under the top bar while scrolling; the sections' menu (lg,
  // sticky) goes under it: its height (it wraps, and grows with docked buttons) is --picker-h
  // on the content.
  const contentRef = useRef<HTMLDivElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const content = contentRef.current;
    const picker = pickerRef.current;
    if (!content) return;
    if (!picker) {
      content.style.removeProperty('--picker-h');
      return;
    }
    const observer = new ResizeObserver(() => {
      content.style.setProperty('--picker-h', `${String(picker.offsetHeight)}px`);
    });
    observer.observe(picker);
    return () => {
      observer.disconnect();
    };
  }, [onSummary, state.status]);
  // The room on the picker's right, where a section's toolbar docks (see PageToolbar).
  const [dockSlot, setDockSlot] = useState<HTMLDivElement | null>(null);
  const dock = useMemo<ToolbarDock | null>(
    () => (dockSlot ? { band: pickerRef, slot: dockSlot } : null),
    [dockSlot],
  );
  const [sharing, setSharing] = useState(false);

  if (state.status === 'loading') return <TournamentLoading />;

  if (state.status === 'error') {
    return (
      <div className="page-container py-16">
        <EmptyState
          icon={ServerCrash}
          title="No se pudo cargar el torneo"
          text={state.message}
          photo={false}
        >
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
  // Configuración is only for the organizer.
  const sections = sectionsFor(tournament.view.competition.modality, onSummary).filter(
    ({ to }) => tournament.canEdit || to !== 'configuracion',
  );
  const details: [LucideIcon, string | null][] = [
    [Table2, settings.sport],
    [ListOrdered, settings.format],
    [CalendarDays, dateRangeText(settings)],
    [MapPin, settings.location],
  ];

  return (
    <>
      {/* The tournament's cover: its sport's photo in a frame, the name, its state and details. */}
      <PhotoBanner src={sportPhoto(settings.sport)} compact className="mb-0">
        {/* The trail is the way back (no «Volver» beside it: both went to the same place). */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <nav
            aria-label="Ruta de navegación"
            className="flex min-w-0 items-center gap-1 text-sm font-medium"
          >
            <Link to="/mis-torneos" className="-my-2 py-2 text-neutral-300 hover:text-white">
              Mis torneos
            </Link>
            <ChevronRight className="size-3.5 shrink-0 text-neutral-400" aria-hidden="true" />
            <span aria-current="page" className="truncate text-neutral-200">
              {name}
            </span>
          </nav>
        </div>
        {/* One slim row: the name and its state, then the details (they wrap when narrow). */}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="title-page">{name}</h1>
          <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>
          {/* The organizer's links: the broadcast's (live scoreboards) and the public one (still
              shown read only: its public page stays). */}
          {(tournament.canEdit || tournament.readOnly) && (
            <button
              type="button"
              onClick={() => {
                setSharing(true);
              }}
              className={`${toolButtonClass} sm:ml-auto`}
            >
              <Share2 className="size-4" aria-hidden="true" />
              Compartir
            </button>
          )}
        </div>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-neutral-200">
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
          one (but the summary, which is the whole tournament's). A strip from edge to edge, under
          the cover, that stays under the top bar (h-16 + its border) while
          scrolling (until the end of <main>). On its right, once scrolled up to it, the section's
          toolbar: print, search… (empty and hidden the rest of the time). */}
      {!onSummary && (
        <div
          ref={pickerRef}
          className="edge-fade sticky top-[65px] z-[15] mt-2 bg-canvas/80 py-3 [--edge:rgb(13_16_25/0.8)] backdrop-blur-xl sm:mt-3"
        >
          <div className="page-container flex flex-wrap items-center gap-x-4 gap-y-2">
            <CompetitionPicker tournament={tournament} />
            <div
              ref={setDockSlot}
              className="ml-auto flex flex-wrap items-center justify-end gap-2 empty:hidden"
            />
          </div>
        </div>
      )}

      <ToolbarDockContext value={onSummary ? null : dock}>
        <div ref={contentRef} className="page-container pb-16 sm:pb-24">
          <div className="mt-8 flex flex-col gap-8 sm:mt-10 lg:flex-row lg:gap-10 2xl:gap-14">
            <nav
              aria-label="Secciones del torneo"
              ref={sectionsRef}
              className="relative -mx-4 flex shrink-0 gap-1.5 overflow-x-auto max-md:hidden border-b border-white/10 px-4 pb-3 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:sticky lg:top-[calc(6rem+var(--picker-h,0px))] lg:mx-0 lg:w-48 lg:flex-col lg:self-start lg:overflow-visible lg:border-0 lg:p-0 [&::-webkit-scrollbar]:hidden"
            >
              {/* The section shown: the blue pill slides to it (not to Partidos › Grupos/Llaves). */}
              <SegmentedIndicator
                active={pathname}
                selector=':scope > [aria-current="page"]'
                className="rounded-xl bg-linear-to-r from-primary-500/20 to-primary-500/[0.06] shadow-[inset_0_1px_0_rgb(255_255_255/0.06)] ring-1 ring-primary-400/25 ring-inset"
              />
              {sections.map(({ to, label, icon: Icon }) => (
                <Fragment key={to}>
                  <NavLink
                    to={to}
                    end={to === '.'}
                    viewTransition
                    className={({ isActive }) =>
                      `group relative flex shrink-0 items-center gap-3 rounded-xl px-3 py-2 font-display text-sm font-medium transition-colors ${
                        isActive
                          ? 'text-white [&>svg]:text-primary-300'
                          : 'text-neutral-400 hover:bg-white/[0.04] hover:text-neutral-100'
                      }`
                    }
                  >
                    <Icon className="size-4 shrink-0 transition-colors" aria-hidden="true" />
                    {label}
                  </NavLink>
                  {/* Partidos › Grupos and Partidos › Llaves (doubles: only Llaves). On a
                    computer, a tree hanging from Partidos: a guide line under its icon, the
                    phase shown marked on it. On a phone, small pills, only while in Partidos. */}
                  {to === 'partidos' && !onSummary && (
                    <div
                      role="group"
                      aria-label="Fases de partidos"
                      className={`${onMatches ? 'flex' : 'hidden lg:flex'} shrink-0 gap-1 lg:-mt-0.5 lg:mb-1 lg:ml-[19px] lg:flex-col lg:gap-0.5 lg:border-l lg:border-white/10 lg:pl-3`}
                    >
                      {matchPhasesOf(tournament.view).map((phase) => (
                        <NavLink
                          key={phase}
                          to={`partidos/${phase}`}
                          viewTransition
                          className={({ isActive }) =>
                            `relative flex shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 font-display text-xs font-medium transition-colors lg:before:absolute lg:before:top-1/2 lg:before:-left-[13.5px] lg:before:h-4 lg:before:w-0.5 lg:before:-translate-y-1/2 lg:before:rounded-full lg:before:transition-colors ${
                              isActive
                                ? 'bg-primary-500/15 text-white lg:bg-primary-500/[0.08] lg:before:bg-primary-400'
                                : 'text-neutral-500 hover:bg-white/[0.04] hover:text-neutral-100 lg:before:bg-transparent'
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
              {/* On a phone the sections are on the bar at the bottom (SectionTabBar); in
                  Partidos its phases stay here, at the top, as a segmented control. */}
              {onMatches && !onSummary && (
                <div
                  role="group"
                  aria-label="Fases de partidos"
                  className="relative mb-5 flex gap-1 rounded-xl bg-white/[0.04] p-1 ring-1 ring-white/[0.06] ring-inset md:hidden"
                >
                  {/* The phase shown: the blue tile slides to it. */}
                  <SegmentedIndicator active={pathname} selector=':scope > [aria-current="page"]' />
                  {matchPhasesOf(tournament.view).map((phase) => (
                    <NavLink
                      key={phase}
                      to={`partidos/${phase}`}
                      viewTransition
                      className={({ isActive }) =>
                        `relative flex-1 rounded-lg px-4 py-1.5 text-center font-display text-sm font-medium transition-colors ${
                          isActive ? 'text-white' : 'text-neutral-400 active:bg-white/[0.05]'
                        }`
                      }
                    >
                      {MATCH_PHASE_LABEL[phase]}
                    </NavLink>
                  ))}
                </div>
              )}
              {tournament.readOnly && (
                <div
                  role="status"
                  className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-tertiary-400/30 bg-tertiary-500/10 px-4 py-3 text-sm text-tertiary-100"
                >
                  <Lock className="size-4 shrink-0 text-tertiary-300" aria-hidden="true" />
                  <p className="min-w-0 flex-1">
                    <span className="font-display font-semibold text-white">Solo lectura.</span> Tu
                    suscripción no está activa: ves el torneo y su página pública sigue en línea,
                    pero no puedes cambiarlo.
                  </p>
                  <Button variant="soft" className="h-9" onClick={onSubscribe}>
                    Activar suscripción
                  </Button>
                </div>
              )}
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
                {/* Its empty states show the sport's photo. */}
                <EmptyStatePhotoContext value={sportPhoto(settings.sport)}>
                  <Outlet context={tournament} />
                </EmptyStatePhotoContext>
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
      </ToolbarDockContext>
      <SectionTabBar sections={sections} />
      {(tournament.canEdit || tournament.readOnly) && (
        <ShareModal
          slug={slug}
          open={sharing}
          onClose={() => {
            setSharing(false);
          }}
        />
      )}
    </>
  );
}
