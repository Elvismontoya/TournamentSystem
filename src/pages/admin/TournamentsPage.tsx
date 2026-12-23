import {
  CalendarDays,
  ChevronRight,
  ListOrdered,
  Lock,
  LogIn,
  Plus,
  Table2,
  Trash2,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { canOrganize } from '../../api/auth.ts';
import { ApiError } from '../../api/client.ts';
import { tournamentsApi } from '../../api/tournaments.ts';
import type { TournamentSummary } from '../../api/types.ts';
import { Button } from '../../components/ui/Button.tsx';
import { DivisionMark } from '../../components/ui/DivisionMark.tsx';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import { DEFAULT_TONE, PILL_TONES } from '../../constants/colors.ts';
import { MODALITY_ICONS } from '../../constants/icons.ts';
import { Loader } from '../../components/ui/Loader.tsx';
import { SkeletonCard } from '../../components/ui/Skeleton.tsx';
import { useAuth } from '../../features/auth/authContext.ts';
import { PhotoBanner } from '../../components/ui/PhotoBanner.tsx';
import { photo, sportPhoto } from '../../components/ui/photos.ts';
import type { AppLayoutContext } from '../../layouts/AppLayout.tsx';
import { DeleteTournamentModal } from './DeleteTournamentModal.tsx';

// The organizer's tournaments, from the API (GET /torneos).

const shortDate = new Intl.DateTimeFormat('es', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

function TournamentCard({
  tournament,
  onDelete,
}: {
  tournament: TournamentSummary;
  onDelete: () => void;
}) {
  const { id, name, sport, format, modalities, categories, startDate, registered } = tournament;
  const divisions = tournament.divisions ?? [];
  return (
    // The whole card opens the tournament (the link's ::after covers it); the delete button
    // sits above that cover, so it isn't a button inside a link.
    <div className="group lift relative flex h-full animate-enter flex-col overflow-hidden surface rounded-3xl border transition-colors hover:border-primary-400/50">
      {/* The sport's photo on top, framed inside the card, with the sport as a label. */}
      <div className="relative isolate m-1.5 mb-0 h-36 overflow-hidden rounded-2xl">
        <img
          src={sportPhoto(sport)}
          alt=""
          loading="lazy"
          className="absolute inset-0 -z-20 size-full object-cover transition duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transform-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-linear-to-t from-neutral-950/70 via-neutral-950/10 to-transparent"
        />
        <span className="absolute top-3 left-3 inline-flex h-6 items-center gap-1.5 rounded-lg bg-neutral-950/65 px-2 font-display text-xs font-medium text-white ring-1 ring-white/15 backdrop-blur-md ring-inset">
          <Table2 className="size-3.5" aria-hidden="true" />
          {sport}
        </span>
        {/* Its branches, each in its colour (♂ light blue, ♀ pink, ⚥ amber). */}
        {divisions.length > 0 && (
          <span
            title={divisions.join(' · ')}
            className="absolute top-3 right-3 inline-flex h-6 items-center gap-1.5 rounded-lg bg-neutral-950/65 px-2 ring-1 ring-white/15 backdrop-blur-md ring-inset"
          >
            <span className="sr-only">Ramas: {divisions.join(', ')}</span>
            {divisions.map((division) => (
              <DivisionMark key={division} division={division} />
            ))}
          </span>
        )}
      </div>
      {/* Not positioned: the link's ::after must stretch over the whole card (photo too). */}
      <div className="px-5 pt-4 pb-5">
        <Link
          to={`/torneos/${encodeURIComponent(id)}`}
          className="font-display text-lg leading-snug font-semibold tracking-[-0.02em] text-white after:absolute after:inset-0 after:rounded-3xl"
        >
          {name}
        </Link>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-neutral-400">
          <ListOrdered className="size-3.5 shrink-0" aria-hidden="true" />
          {format}
        </p>
        {/* Modalities as pills with their icon and colour; categories with their age dot. */}
        <ul aria-label="Modalidades" className="mt-4 flex flex-wrap gap-1.5">
          {modalities.map((modality) => {
            const Icon = MODALITY_ICONS[modality];
            const tone = PILL_TONES[modality] ?? DEFAULT_TONE;
            return (
              <li
                key={modality}
                className={`inline-flex h-6 items-center gap-1 rounded-lg border px-2 text-[11px] font-medium text-neutral-100 ${tone.chosen}`}
              >
                {Icon && <Icon className={`size-3 ${tone.text}`} aria-hidden="true" />}
                {modality}
              </li>
            );
          })}
        </ul>
        {categories.length > 0 && (
          <ul aria-label="Categorías" className="mt-2 flex flex-wrap gap-1.5">
            {categories.map((category) => (
              <li
                key={category}
                className="inline-flex h-6 items-center gap-1.5 rounded-lg border border-white/[0.08] px-2 text-[11px] text-neutral-300"
              >
                <span
                  aria-hidden="true"
                  className={`size-1.5 rounded-full border ${(PILL_TONES[category] ?? DEFAULT_TONE).dot}`}
                />
                {category}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="mx-5 mt-auto flex items-center justify-between border-t border-white/[0.07] pt-3 pb-3.5 text-xs text-neutral-400">
        <span className="flex items-center gap-1.5">
          <CalendarDays className="size-3.5" aria-hidden="true" />
          {startDate ? shortDate.format(new Date(`${startDate}T00:00:00Z`)) : 'Sin fecha'}
        </span>
        <span className="flex items-center gap-1.5">
          <Users className="size-3.5" aria-hidden="true" />
          {registered} {registered === 1 ? 'inscrito' : 'inscritos'}
        </span>
        <span className="flex items-center gap-1">
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Eliminar el torneo ${name}`}
            title="Eliminar torneo"
            className="relative z-10 grid size-8 place-items-center rounded-lg text-neutral-500 transition-colors hover:bg-red-500/10 hover:text-red-300"
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
          <ChevronRight
            className="size-4 text-neutral-600 transition-transform group-hover:translate-x-0.5 group-hover:text-primary-300"
            aria-hidden="true"
          />
        </span>
      </div>
    </div>
  );
}

type ListState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; tournaments: TournamentSummary[] };

/** "Mis torneos": the logged-in organizer's tournaments; without a session, a call to log in. */
export function TournamentsPage() {
  const { openLogin } = useOutletContext<AppLayoutContext>();
  const { user, checking } = useAuth();

  if (checking) {
    return <Loader label="Comprobando la sesión…" className="page-container py-20" />;
  }
  if (!user) {
    return (
      <div className="page-container py-10 sm:py-16">
        <EmptyState
          icon={LogIn}
          title="Inicia sesión"
          text="Tus torneos aparecen aquí cuando entras con tu cuenta de organizador."
        >
          <Button onClick={openLogin}>
            <LogIn className="size-4" aria-hidden="true" />
            Iniciar sesión
          </Button>
        </EmptyState>
      </div>
    );
  }
  // Keyed by account: logging in with another one loads its own list.
  return <TournamentList key={user.id} />;
}

function TournamentList() {
  const { openCreateTournament, openPlans } = useOutletContext<AppLayoutContext>();
  const { user } = useAuth();
  // No active subscription: its tournaments are read only (their public pages stay).
  const subscribed = user !== null && canOrganize(user);
  const [state, setState] = useState<ListState>({ status: 'loading' });
  // Tournament whose deletion is being confirmed.
  const [deleting, setDeleting] = useState<TournamentSummary | null>(null);

  useEffect(() => {
    let active = true;
    tournamentsApi.list().then(
      (tournaments) => {
        if (active) setState({ status: 'ready', tournaments });
      },
      (error: unknown) => {
        if (active) {
          setState({
            status: 'error',
            message:
              error instanceof ApiError ? error.message : 'No se pudieron cargar los torneos.',
          });
        }
      },
    );
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <PhotoBanner src={photo('estadio-noche.jpg')}>
        <p className="font-display text-sm font-medium text-neutral-300">Panel del organizador</p>
        <h1 className="mt-2 title-page">Mis torneos</h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-neutral-200 sm:text-base">
          Administra tus torneos desde aquí: inscritos, grupos, llaves y resultados.
        </p>
      </PhotoBanner>

      <div className="page-container page-stack pb-16 sm:pb-24">
        {state.status === 'loading' && (
          <p role="status" className="sr-only">
            Cargando torneos…
          </p>
        )}
        {state.status === 'error' && (
          <p role="alert" className="text-sm text-red-300">
            {state.message}
          </p>
        )}

        {!subscribed && state.status === 'ready' && state.tournaments.length > 0 && (
          <div
            role="status"
            className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-tertiary-400/30 bg-tertiary-500/10 px-4 py-3 text-sm text-tertiary-100"
          >
            <Lock className="size-4 shrink-0 text-tertiary-300" aria-hidden="true" />
            <p className="min-w-0 flex-1">
              <span className="font-display font-semibold text-white">
                Tus torneos están en solo lectura.
              </span>{' '}
              Tu suscripción no está activa: puedes verlos y sus páginas públicas siguen en línea.
            </p>
            <Button variant="soft" className="h-9" onClick={openPlans}>
              Activar suscripción
            </Button>
          </div>
        )}

        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6 2xl:grid-cols-4">
          {/* Loading: the cards that are coming, in the grid they will fill (before «Nuevo
              torneo», which so stays where it will be). */}
          {state.status === 'loading' &&
            ['a', 'b', 'c'].map((key) => (
              <li
                key={key}
                aria-hidden="true"
                className={`skeleton-area ${key === 'c' ? 'hidden lg:block' : ''}`}
              >
                <SkeletonCard photo />
              </li>
            ))}
          {state.status === 'ready' &&
            state.tournaments.map((tournament) => (
              <li key={tournament.id}>
                <TournamentCard
                  tournament={tournament}
                  onDelete={() => {
                    setDeleting(tournament);
                  }}
                />
              </li>
            ))}
          <li>
            <button
              type="button"
              onClick={openCreateTournament}
              className="grid h-full min-h-72 w-full place-items-center rounded-3xl border border-dashed border-white/[0.12] p-5 text-neutral-400 transition-colors hover:border-primary-400/60 hover:bg-primary-500/[0.04] hover:text-white"
            >
              <span className="flex flex-col items-center gap-3 font-display text-sm font-medium">
                <span className="grid size-11 place-items-center rounded-2xl bg-linear-to-b from-primary-500/20 to-primary-500/[0.06] text-primary-200 shadow-[inset_0_1px_0_rgb(255_255_255/0.08)] ring-1 ring-primary-400/25">
                  <Plus className="size-5" aria-hidden="true" />
                </span>
                Nuevo torneo
              </span>
            </button>
          </li>
        </ul>

        {deleting && (
          <DeleteTournamentModal
            tournament={deleting}
            onClose={() => {
              setDeleting(null);
            }}
            onDeleted={(id) => {
              setState((current) =>
                current.status === 'ready'
                  ? { ...current, tournaments: current.tournaments.filter((t) => t.id !== id) }
                  : current,
              );
            }}
          />
        )}
      </div>
    </>
  );
}
