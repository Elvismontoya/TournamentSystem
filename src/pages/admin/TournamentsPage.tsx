import {
  CalendarDays,
  ChevronRight,
  ListOrdered,
  LogIn,
  Plus,
  Table2,
  Trash2,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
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
import { BackButton } from '../../components/ui/BackButton.tsx';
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
    <div className="group lift relative flex h-full animate-enter flex-col overflow-hidden rounded-3xl border border-white/10 bg-neutral-900/45 backdrop-blur-sm hover:border-primary-400/60">
      {/* The sport's photo on top, with the sport as a pill. */}
      <div className="grain relative isolate h-36 overflow-hidden">
        <img
          src={sportPhoto(sport)}
          alt=""
          loading="lazy"
          className="absolute inset-0 -z-20 size-full object-cover transition duration-700 ease-out group-hover:scale-105 motion-reduce:transform-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-linear-to-t from-neutral-900 via-neutral-900/40 to-transparent"
        />
        <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-secondary-500 px-3 py-1 font-display text-[11px] font-semibold tracking-wider text-neutral-950 uppercase shadow-md shadow-secondary-500/30">
          <Table2 className="size-3.5" aria-hidden="true" />
          {sport}
        </span>
        {/* Its branches, each in its colour (♂ light blue, ♀ pink, ⚥ amber). */}
        {divisions.length > 0 && (
          <span
            title={divisions.join(' · ')}
            className="absolute top-4 right-4 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-neutral-950/55 px-2.5 py-1.5 backdrop-blur-md"
          >
            <span className="sr-only">Ramas: {divisions.join(', ')}</span>
            {divisions.map((division) => (
              <DivisionMark key={division} division={division} />
            ))}
          </span>
        )}
      </div>
      {/* Not positioned: the link's ::after must stretch over the whole card (photo too). */}
      <div className="px-5 pt-5">
        <Link
          to={`/torneos/${encodeURIComponent(id)}`}
          className="font-poster text-3xl leading-none tracking-tight text-white uppercase after:absolute after:inset-0 after:rounded-3xl"
        >
          {name}
        </Link>
        <p className="mt-2 flex items-center gap-1.5 text-xs text-neutral-400">
          <ListOrdered className="size-3.5 shrink-0" aria-hidden="true" />
          {format}
        </p>
        {/* Modalities as pills with their icon and colour; categories with their age dot. */}
        <ul aria-label="Modalidades" className="mt-3 flex flex-wrap gap-1.5">
          {modalities.map((modality) => {
            const Icon = MODALITY_ICONS[modality];
            const tone = PILL_TONES[modality] ?? DEFAULT_TONE;
            return (
              <li
                key={modality}
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium text-neutral-100 ${tone.chosen}`}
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
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-2 py-0.5 text-[11px] text-neutral-300"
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
      <div className="mx-5 mt-auto flex items-center justify-between border-t border-white/10 py-4 text-xs text-neutral-400">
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
            className="relative z-10 grid size-8 place-items-center rounded-full text-neutral-500 transition-colors hover:bg-red-500/10 hover:text-red-300"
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
  const { openCreateTournament } = useOutletContext<AppLayoutContext>();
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
        <BackButton fallback="/" className="mb-4" />
        <p className="font-display text-xs font-semibold tracking-[0.2em] text-neutral-200 uppercase">
          Panel del organizador
        </p>
        <h1 className="mt-3 font-poster text-[clamp(2.5rem,6vw,4.5rem)] leading-[0.95] tracking-tight text-white uppercase">
          Mis torneos
        </h1>
        <p className="mt-4 max-w-md text-sm leading-relaxed text-neutral-200 sm:text-base">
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
              className="grid h-full min-h-72 w-full place-items-center rounded-3xl border border-dashed border-white/15 p-5 text-neutral-400 transition-colors hover:border-primary-400/60 hover:text-white"
            >
              <span className="flex flex-col items-center gap-3 font-display text-xs font-semibold tracking-wider uppercase">
                <span className="grid size-12 place-items-center rounded-full bg-primary-500/20 text-primary-200 ring-1 ring-primary-400/40">
                  <Plus className="size-6" aria-hidden="true" />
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
