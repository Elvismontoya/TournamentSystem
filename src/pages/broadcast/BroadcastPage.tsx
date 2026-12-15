import {
  ChevronRight,
  Lock,
  LogIn,
  RadioTower,
  RotateCw,
  ServerCrash,
  TriangleAlert,
  Tv,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import {
  broadcastApi,
  type BoardView,
  type LiveMatchInput,
  type LiveMatchView,
  type Side,
} from '../../api/broadcast.ts';
import { Badge } from '../../components/ui/Badge.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { ButtonLink } from '../../components/ui/ButtonLink.tsx';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import { Loader } from '../../components/ui/Loader.tsx';
import { PhotoBanner } from '../../components/ui/PhotoBanner.tsx';
import { sportPhoto } from '../../components/ui/photos.ts';
import { useAuth } from '../../features/auth/authContext.ts';
import {
  LiveScoreboard,
  type ScoreboardActions,
} from '../../features/broadcast/LiveScoreboard.tsx';
import { MatchQueue } from '../../features/broadcast/MatchQueue.tsx';
import { YoutubeStream } from '../../features/broadcast/YoutubeStream.tsx';
import { OverlayLink } from '../../features/broadcast/OverlayLink.tsx';
import { tableQueue } from '../../features/broadcast/tableQueue.ts';
import { useBroadcast, type Broadcast } from '../../features/broadcast/useBroadcast.ts';
import type { AppLayoutContext } from '../../layouts/AppLayout.tsx';

/**
 * A point on the scoreboard at once (the server's answer follows): the set closes if it is won,
 * and the match if that set decides it. Who serves comes with the answer.
 */
function withPoint(board: BoardView, side: Side): BoardView {
  const match = board.current;
  if (!match) return board;
  const { state, rules } = match;
  const points: [number, number] = [...state.points];
  points[side] += 1;
  const lead = points[side] - points[side === 0 ? 1 : 0];
  if (points[side] < rules.gamePoints || lead < rules.winMargin) {
    return { ...board, current: { ...match, state: { ...state, points } } };
  }
  const setsWon: [number, number] = [...state.setsWon];
  setsWon[side] += 1;
  const finished = setsWon[side] >= Math.ceil(rules.bestOf / 2);
  const next: LiveMatchView = {
    ...match,
    state: {
      ...state,
      sets: [...state.sets, points],
      points: [0, 0],
      setsWon,
      finished,
      winner: finished ? side : null,
      server: finished ? null : state.server,
      receiver: finished ? null : state.receiver,
    },
  };
  return { ...board, current: next };
}

/**
 * Transmisión: the live scoreboards of a tournament's tables, for its broadcasters (accounts
 * the organizer shared the broadcast link with) and its organizer. Only for the stream: the
 * tournament's results are entered as always.
 */
export function BroadcastPage() {
  const { user, checking } = useAuth();
  const { openLogin } = useOutletContext<AppLayoutContext>();

  if (checking) return <Loader label="Comprobando la sesión…" className="page-container py-20" />;
  if (!user) {
    return (
      <div className="page-container py-16">
        <EmptyState
          icon={Lock}
          title="Transmisión privada"
          text="Inicia sesión con la cuenta a la que le compartieron la transmisión."
        >
          <Button onClick={openLogin}>
            <LogIn className="size-4" aria-hidden="true" />
            Iniciar sesión
          </Button>
        </EmptyState>
      </div>
    );
  }
  return <BroadcastWorkspace key={user.id} />;
}

function BroadcastWorkspace() {
  const { slug = '' } = useParams();
  const state = useBroadcast(slug);

  if (state.status === 'loading') {
    return (
      <div className="page-container grid min-h-[60svh] place-items-center py-16">
        <Loader size="lg" label="Cargando transmisión…" />
      </div>
    );
  }
  if (state.status === 'error') {
    return (
      <div className="page-container py-16">
        <EmptyState
          icon={ServerCrash}
          title="No se pudo cargar la transmisión"
          text={state.message}
        >
          <Button variant="soft" onClick={state.retry}>
            <RotateCw className="size-4" aria-hidden="true" />
            Reintentar
          </Button>
          <ButtonLink to="/transmisiones" variant="outlined">
            Ir a mis transmisiones
          </ButtonLink>
        </EmptyState>
      </div>
    );
  }
  return <Workspace slug={slug} broadcast={state.broadcast} />;
}

function Workspace({ slug, broadcast }: { slug: string; broadcast: Broadcast }) {
  const { view, data } = broadcast;
  const [params, setParams] = useSearchParams();
  // The table chosen (in the address, so a reload stays on it): else the first one on air.
  const fromAddress = Number(params.get('mesa'));
  const table =
    Number.isInteger(fromAddress) && fromAddress >= 1 && fromAddress <= view.tables
      ? fromAddress
      : (view.boards.find((board) => board.current)?.table ?? view.boards.at(0)?.table ?? 1);
  const board = broadcast.boardOf(table);
  const [opening, setOpening] = useState(false);

  const chooseTable = (next: number) => {
    setParams({ mesa: String(next) }, { replace: true });
  };
  const act = (run: () => Promise<BoardView>, optimistic?: (board: BoardView) => BoardView) =>
    broadcast.act(table, run, optimistic);

  const queue = board ? tableQueue(data, table, board.loaded) : [];
  // One match loaded at a time (a double click doesn't load two).
  const [loading, setLoading] = useState(false);
  const load = (match: LiveMatchInput) => {
    if (loading) return;
    setLoading(true);
    void act(() => broadcastApi.loadMatch(slug, table, match)).then(() => {
      setLoading(false);
    });
  };
  const nextInQueue = queue.at(0);

  const actions: ScoreboardActions = {
    point: (side) => {
      void act(
        () => broadcastApi.addEvent(slug, table, { type: 'point', side }),
        (current) => withPoint(current, side),
      );
    },
    serve: (serve) => {
      void act(() => broadcastApi.setServe(slug, table, serve));
    },
    card: (side, card) => {
      void act(() => broadcastApi.addEvent(slug, table, { type: 'card', side, card }));
    },
    undo: () => {
      void act(() => broadcastApi.undo(slug, table));
    },
    adjust: (points) => {
      void act(() => broadcastApi.addEvent(slug, table, { type: 'adjust', points }));
    },
    walkover: (side) => {
      void act(() => broadcastApi.addEvent(slug, table, { type: 'walkover', side }));
    },
    remove: () => {
      void act(() => broadcastApi.removeMatch(slug, table));
    },
  };

  return (
    <>
      <PhotoBanner src={sportPhoto(data.settings.sport)} compact>
        <nav
          aria-label="Ruta de navegación"
          className="flex items-center gap-1 text-[11px] font-semibold tracking-[0.18em] uppercase"
        >
          <Link to="/transmisiones" className="text-neutral-300 hover:text-white">
            Mis transmisiones
          </Link>
          <ChevronRight className="size-3.5 text-neutral-400" aria-hidden="true" />
          <span aria-current="page" className="truncate text-neutral-200">
            {view.tournament}
          </span>
        </nav>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="title-page">{view.tournament}</h1>
          <Badge tone="primary">{view.role === 'organizer' ? 'Organizador' : 'Transmisión'}</Badge>
        </div>
        <p className="mt-3 max-w-xl text-sm text-neutral-200">
          Marcadores en vivo para la transmisión. No cambian los resultados del torneo.
        </p>
      </PhotoBanner>

      <div className="page-container flex flex-col gap-6 pb-16 sm:pb-24">
        {/* The tables: the ones on air marked. */}
        <nav aria-label="Mesas" className="relative z-10 -mt-4 flex flex-wrap gap-1.5">
          {Array.from({ length: view.tables }, (_, index) => index + 1).map((number) => {
            const onAir = Boolean(broadcast.boardOf(number)?.current);
            return (
              <button
                key={number}
                type="button"
                aria-current={number === table ? 'page' : undefined}
                onClick={() => {
                  chooseTable(number);
                }}
                className={`flex h-10 items-center gap-2 rounded-full px-4 font-display text-xs font-semibold tracking-wider uppercase transition-colors ${
                  number === table
                    ? 'bg-primary-600 text-white shadow-lg shadow-primary-600/30'
                    : 'border border-white/10 text-neutral-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {onAir && (
                  <span
                    className="size-2 rounded-full bg-red-500 shadow-[0_0_6px] shadow-red-500"
                    aria-label="al aire"
                  />
                )}
                Mesa {number}
              </button>
            );
          })}
        </nav>

        {broadcast.actionError && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
          >
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span className="flex-1">{broadcast.actionError}</span>
            <button
              type="button"
              onClick={broadcast.dismissActionError}
              aria-label="Cerrar aviso"
              className="rounded p-0.5 text-red-300 hover:bg-red-500/20"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </p>
        )}

        {!board ? (
          <EmptyState
            icon={Tv}
            title={`La mesa ${String(table)} no se transmite`}
            text="Al transmitirla se cargan sus partidos programados, uno tras otro, y obtiene su marcador en vivo para la transmisión."
          >
            <Button
              disabled={opening}
              onClick={() => {
                setOpening(true);
                void act(() => broadcastApi.openBoard(slug, table)).then(() => {
                  setOpening(false);
                });
              }}
            >
              <RadioTower className="size-4" aria-hidden="true" />
              Transmitir la mesa {table}
            </Button>
          </EmptyState>
        ) : (
          <>
            {/* The table's live stream on YouTube (the public page shows it) and its overlay for
              OBS. Keyed by table: each one starts with its own fields. */}
            <div className="grid gap-3 xl:grid-cols-2">
              <YoutubeStream
                key={`youtube-${String(table)}`}
                table={table}
                youtube={board.youtube}
                onSave={(url) => act(() => broadcastApi.setYoutube(slug, table, url))}
              />
              <OverlayLink
                key={`overlay-${String(table)}`}
                table={table}
                code={board.code}
                onRenew={() => act(() => broadcastApi.renewCode(slug, table))}
              />
            </div>
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-8">
              <section aria-label={`Marcador de la mesa ${String(table)}`}>
                {board.current ? (
                  <LiveScoreboard
                    key={board.current.id}
                    match={board.current}
                    actions={actions}
                    next={
                      nextInQueue
                        ? {
                            label: nextInQueue.input.players
                              .map((side) => side.join(' / '))
                              .join(' vs '),
                            load: () => {
                              load(nextInQueue.input);
                            },
                          }
                        : null
                    }
                  />
                ) : (
                  <EmptyState
                    icon={Tv}
                    title="Sin partido al aire"
                    text="Carga el siguiente partido programado en esta mesa, o escribe uno a mano."
                  />
                )}
              </section>
              <aside className="lg:border-l lg:border-white/10 lg:pl-8">
                <MatchQueue
                  table={table}
                  items={queue}
                  busy={loading}
                  onLoad={load}
                  onRefresh={() => {
                    void broadcast.refreshTournament();
                  }}
                  defaultBestOf={data.settings.setsPerMatch}
                />
              </aside>
            </div>
          </>
        )}
      </div>
    </>
  );
}
