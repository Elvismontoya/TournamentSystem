import { CalendarDays, ChevronRight, LogIn, MapPin, RadioTower, Table2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { ApiError } from '../../api/client.ts';
import { broadcastApi, type BroadcastListing } from '../../api/broadcast.ts';
import { Button } from '../../components/ui/Button.tsx';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import { Loader } from '../../components/ui/Loader.tsx';
import { SkeletonArea, SkeletonCard } from '../../components/ui/Skeleton.tsx';
import { BackButton } from '../../components/ui/BackButton.tsx';
import { PhotoBanner } from '../../components/ui/PhotoBanner.tsx';
import { photo } from '../../components/ui/photos.ts';
import { useAuth } from '../../features/auth/authContext.ts';
import { dateRangeText } from '../../features/tournament/settingsText.ts';
import type { AppLayoutContext } from '../../layouts/AppLayout.tsx';

type ListState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; broadcasts: BroadcastListing[] };

/** «Mis transmisiones»: the tournaments shared with this account to run their scoreboards. */
export function BroadcastsPage() {
  const { openLogin } = useOutletContext<AppLayoutContext>();
  const { user, checking } = useAuth();

  if (checking) return <Loader label="Comprobando la sesión…" className="page-container py-20" />;
  if (!user) {
    return (
      <div className="page-container py-10 sm:py-16">
        <EmptyState
          icon={LogIn}
          title="Inicia sesión"
          text="Las transmisiones que te compartan aparecen aquí cuando entras con tu cuenta."
        >
          <Button onClick={openLogin}>
            <LogIn className="size-4" aria-hidden="true" />
            Iniciar sesión
          </Button>
        </EmptyState>
      </div>
    );
  }
  return <BroadcastList key={user.id} />;
}

function BroadcastList() {
  const [state, setState] = useState<ListState>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    broadcastApi.mine().then(
      (broadcasts) => {
        if (active) setState({ status: 'ready', broadcasts });
      },
      (error: unknown) => {
        if (active) {
          setState({
            status: 'error',
            message:
              error instanceof ApiError
                ? error.message
                : 'No se pudieron cargar las transmisiones.',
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
      <PhotoBanner src={photo('estadio-noche.jpg')} compact>
        <BackButton fallback="/" className="mb-4" />
        <h1 className="font-poster text-[clamp(2.5rem,6vw,4.5rem)] leading-[0.95] tracking-tight text-white uppercase">
          Mis transmisiones
        </h1>
        <p className="mt-4 max-w-md text-sm leading-relaxed text-neutral-200 sm:text-base">
          Los torneos en los que llevas los marcadores en vivo de las mesas.
        </p>
      </PhotoBanner>

      <div className="page-container page-stack pb-16 sm:pb-24">
        {state.status === 'loading' && (
          <SkeletonArea
            label="Cargando transmisiones…"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            <SkeletonCard />
            <SkeletonCard />
            <div className="hidden lg:block">
              <SkeletonCard />
            </div>
          </SkeletonArea>
        )}
        {state.status === 'error' && (
          <p role="alert" className="text-sm text-red-300">
            {state.message}
          </p>
        )}
        {state.status === 'ready' && state.broadcasts.length === 0 && (
          <EmptyState
            icon={RadioTower}
            title="Aún no tienes transmisiones"
            text="Pide al organizador del torneo su enlace de transmisión y ábrelo con esta cuenta."
          />
        )}
        {state.status === 'ready' && state.broadcasts.length > 0 && (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {state.broadcasts.map((broadcast) => {
              const dates = dateRangeText(broadcast);
              return (
                <li key={broadcast.slug}>
                  <Link
                    to={`/transmision/${encodeURIComponent(broadcast.slug)}`}
                    className="group lift flex h-full animate-enter flex-col gap-3 rounded-3xl border border-white/10 bg-neutral-900/45 p-5 backdrop-blur-sm hover:border-primary-400/60"
                  >
                    <span className="flex items-start justify-between gap-3">
                      <span className="font-poster text-2xl leading-none tracking-normal text-white uppercase">
                        {broadcast.name}
                      </span>
                      <ChevronRight
                        className="mt-1 size-4 shrink-0 text-neutral-600 transition-transform group-hover:translate-x-0.5 group-hover:text-primary-300"
                        aria-hidden="true"
                      />
                    </span>
                    <span className="mt-auto flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-400">
                      {dates && (
                        <span className="flex items-center gap-1.5">
                          <CalendarDays className="size-3.5" aria-hidden="true" />
                          {dates}
                        </span>
                      )}
                      {broadcast.location && (
                        <span className="flex items-center gap-1.5">
                          <MapPin className="size-3.5" aria-hidden="true" />
                          {broadcast.location}
                        </span>
                      )}
                      <span className="flex items-center gap-1.5">
                        <Table2 className="size-3.5" aria-hidden="true" />
                        {broadcast.tables} {broadcast.tables === 1 ? 'mesa' : 'mesas'}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
