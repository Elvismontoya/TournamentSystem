import { CalendarDays, Radio, TriangleAlert, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { profileApi, type AccountStats } from '../../api/auth.ts';
import { ApiError } from '../../api/client.ts';
import { Card } from '../../components/ui/Card.tsx';
import { Skeleton, SkeletonArea } from '../../components/ui/Skeleton.tsx';
import { Figure, MonthBars, ShareBars, StatTitle } from '../../components/ui/stats.tsx';
import { dateText } from '../../features/auth/roles.ts';

// Mi perfil's statistics: the account's own tournaments (their state, people and matches, created
// per month, by sport and by format) and what it scores live, in its tournaments and the ones
// shared with it. Loaded on their own, so the rest of the profile doesn't wait for them.

/** «1 torneo» / «3 torneos» as a figure's label. */
const label = (count: number, one: string, many: string) => (count === 1 ? one : many);

/** The tournaments it created; a line when there are none. */
function OrganizedCard({ organized }: { organized: AccountStats['organized'] }) {
  return (
    <Card>
      <StatTitle icon={Trophy}>Tus torneos</StatTitle>
      {organized.total === 0 ? (
        <p className="text-sm text-neutral-400">
          Aún no has creado torneos. Cuando lo hagas, aquí verás cómo van.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
            <Figure value={organized.total} label={label(organized.total, 'creado', 'creados')} />
            <Figure value={organized.inProgress} label="en curso" />
            <Figure
              value={organized.finished}
              label={label(organized.finished, 'terminado', 'terminados')}
            />
            <Figure
              value={organized.published}
              label={label(organized.published, 'publicado', 'publicados')}
              note="Con página pública"
            />
            <Figure
              value={organized.players}
              label={label(organized.players, 'jugador inscrito', 'jugadores inscritos')}
            />
            <Figure
              value={organized.delegations}
              label={label(organized.delegations, 'delegación', 'delegaciones')}
            />
            <Figure value={organized.teams} label={label(organized.teams, 'equipo', 'equipos')} />
            <Figure
              value={organized.matches}
              label={label(organized.matches, 'partido jugado', 'partidos jugados')}
            />
          </div>
          <div className="mt-8 grid gap-8 lg:grid-cols-[3fr_2fr]">
            <MonthBars label="Torneos creados por mes" months={organized.created} />
            <div className="flex flex-col gap-6">
              <div>
                <p className="mb-3 text-sm font-medium text-neutral-300">Por deporte</p>
                <ShareBars
                  items={organized.bySport.map((item) => ({
                    label: item.sport,
                    count: item.count,
                  }))}
                  empty="Aún no hay torneos."
                />
              </div>
              <div>
                <p className="mb-3 text-sm font-medium text-neutral-300">Por formato</p>
                <ShareBars
                  items={organized.byFormat.map((item) => ({
                    label: item.format,
                    count: item.count,
                  }))}
                  empty="Aún no hay torneos."
                />
              </div>
            </div>
          </div>
          <Link
            to="/mis-torneos"
            className="mt-6 inline-block text-xs font-medium text-primary-300 hover:text-primary-200"
          >
            Ver mis torneos →
          </Link>
        </>
      )}
    </Card>
  );
}

/** What it scored live; a line when nothing yet. */
function LiveCard({ live }: { live: AccountStats['live'] }) {
  const nothing = live.broadcasts === 0 && live.tables === 0;
  return (
    <Card>
      <StatTitle icon={Radio}>Marcador en vivo</StatTitle>
      {nothing ? (
        <p className="text-sm text-neutral-400">
          Aún no has llevado marcadores en vivo. Cuando transmitas una mesa, aquí se contarán sus
          partidos y puntos.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
            <Figure
              value={live.broadcasts}
              label={label(live.broadcasts, 'torneo que transmites', 'torneos que transmites')}
              note="Compartidos contigo"
            />
            <Figure value={live.tables} label={label(live.tables, 'mesa', 'mesas')} />
            <Figure
              value={live.matches}
              label={label(live.matches, 'partido en vivo', 'partidos en vivo')}
            />
            <Figure
              value={live.points}
              label={label(live.points, 'punto anotado', 'puntos anotados')}
            />
          </div>
          <p className="mt-4 text-xs text-neutral-500">
            Mesas, partidos y puntos cuentan los de tus torneos y los de los torneos que te
            compartieron.
          </p>
        </>
      )}
    </Card>
  );
}

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; stats: AccountStats };

/** «Tus estadísticas»: loaded when the profile opens. */
export function ProfileStats() {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    profileApi.stats().then(
      (stats) => {
        if (active) setState({ status: 'ready', stats });
      },
      (failure: unknown) => {
        if (active) {
          setState({
            status: 'error',
            message:
              failure instanceof ApiError
                ? failure.message
                : 'No se pudieron cargar tus estadísticas.',
          });
        }
      },
    );
    return () => {
      active = false;
    };
  }, []);

  return (
    <section aria-labelledby="profile-stats" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="profile-stats" className="title-card">
          Tus estadísticas
        </h2>
        {state.status === 'ready' && (
          <p className="flex items-center gap-1.5 text-xs text-neutral-400">
            <CalendarDays className="size-3.5" aria-hidden="true" />
            En la plataforma desde el {dateText(state.stats.since)}
          </p>
        )}
      </div>
      {state.status === 'loading' && (
        <SkeletonArea label="Cargando tus estadísticas…" className="flex flex-col gap-4">
          <Skeleton className="h-72 rounded-3xl" />
          <Skeleton className="h-36 rounded-3xl" />
        </SkeletonArea>
      )}
      {state.status === 'error' && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {state.message}
        </p>
      )}
      {state.status === 'ready' && (
        <>
          <OrganizedCard organized={state.stats.organized} />
          <LiveCard live={state.stats.live} />
        </>
      )}
    </section>
  );
}
