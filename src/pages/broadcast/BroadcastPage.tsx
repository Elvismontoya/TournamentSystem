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
import { useEffect, useState } from 'react';
import { Link, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import {
  broadcastApi,
  type BoardView,
  type LiveMatchInput,
  type PlayedMatch,
} from '../../api/broadcast.ts';
import { Badge } from '../../components/ui/Badge.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { ButtonLink } from '../../components/ui/ButtonLink.tsx';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import { Loader } from '../../components/ui/Loader.tsx';
import { PhotoBanner } from '../../components/ui/PhotoBanner.tsx';
import { sportPhoto } from '../../components/ui/photos.ts';
import { useAuth } from '../../features/auth/authContext.ts';
import { LiveScoreboard } from '../../features/broadcast/LiveScoreboard.tsx';
import { MatchQueue } from '../../features/broadcast/MatchQueue.tsx';
import { YoutubeStream } from '../../features/broadcast/YoutubeStream.tsx';
import { OverlayEditor } from '../../features/broadcast/OverlayEditor.tsx';
import { OverlayLink } from '../../features/broadcast/OverlayLink.tsx';
import { fullDesign } from '../../features/live/overlayDesign.ts';
import { PlayedMatches } from '../../features/broadcast/PlayedMatches.tsx';
import { RefereeLink } from '../../features/broadcast/RefereeLink.tsx';
import { SavedNotice } from '../../features/broadcast/SavedNotice.tsx';
import { StopTable } from '../../features/broadcast/StopTable.tsx';
import { TablePicker } from '../../features/broadcast/TablePicker.tsx';
import { scoreboardActions } from '../../features/broadcast/scoreboardActions.ts';
import { useLiveBoard } from '../../features/live/useLiveBoard.ts';
import { tableQueue } from '../../features/broadcast/tableQueue.ts';
import { useBroadcast, type Broadcast } from '../../features/broadcast/useBroadcast.ts';
import type { AppLayoutContext } from '../../layouts/AppLayout.tsx';

/**
 * Transmisión: the live scoreboards of a tournament's tables, for its broadcasters (accounts
 * the organizer shared the broadcast link with) and its organizer. The matches of the program
 * write their result in the tournament as their sets close.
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
          photo={false}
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
  // «Diseño del overlay» open (for every table).
  const [designing, setDesigning] = useState(false);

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
  // A match of «Terminados» back on air (to fix its score): one at a time, as loading.
  const resume = (matchId: string) => {
    if (loading) return;
    setLoading(true);
    void act(() => broadcastApi.resumeMatch(slug, table, matchId)).then(() => {
      setLoading(false);
    });
  };
  const playing = Boolean(board?.current?.state.started && !board.current.state.finished);
  // «Terminados»: the match on air joins it as soon as it ends (it stays on the scoreboard and
  // the overlay until the next one), then the ones that left the air.
  const current = board?.current ?? null;
  const endedOnAir: PlayedMatch | null =
    current?.state.finished === true
      ? {
          id: current.id,
          order: current.order,
          reference: current.reference,
          competition: current.competition,
          phase: current.phase,
          players: current.players,
          teams: current.teams,
          finished: true,
          winner: current.state.winner,
          walkover: current.state.walkover,
          sets: current.state.sets,
        }
      : null;
  const played = [...(endedOnAir ? [endedOnAir] : []), ...(board?.played ?? [])];

  const actions = scoreboardActions(
    {
      addEvent: (event) => broadcastApi.addEvent(slug, table, event),
      setServe: (serve) => broadcastApi.setServe(slug, table, serve),
      nextSet: (auto) => broadcastApi.nextSet(slug, table, auto),
      removeCard: (side, card) => broadcastApi.removeCard(slug, table, side, card),
      rename: (names) => broadcastApi.renameMatch(slug, table, names),
      removeMatch: () => broadcastApi.removeMatch(slug, table),
    },
    act,
  );

  // What the table's referee does on the tablet shows up here as it happens.
  const live = useLiveBoard(board?.code ?? null);
  const { receive } = broadcast;
  useEffect(() => {
    if (live.status === 'live') receive(live.board);
  }, [live, receive]);

  return (
    <>
      <PhotoBanner src={sportPhoto(data.settings.sport)} compact>
        {/* The trail is the way back (no «Volver» beside it: both went to the same place). */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <nav
            aria-label="Ruta de navegación"
            className="flex min-w-0 items-center gap-1 text-sm font-medium"
          >
            <Link to="/transmisiones" className="-my-2 py-2 text-neutral-300 hover:text-white">
              Mis transmisiones
            </Link>
            <ChevronRight className="size-3.5 shrink-0 text-neutral-400" aria-hidden="true" />
            <span aria-current="page" className="truncate text-neutral-200">
              {view.tournament}
            </span>
          </nav>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="title-page">{view.tournament}</h1>
          <Badge tone="primary">{view.role === 'organizer' ? 'Organizador' : 'Transmisión'}</Badge>
        </div>
        <p className="mt-3 max-w-xl text-sm text-neutral-200">
          Lleva el marcador en vivo de cada mesa. Cada set que se cierra queda guardado en el
          torneo.
        </p>
      </PhotoBanner>

      <div className="page-container flex flex-col gap-6 pb-16 sm:pb-24">
        {/* The tables, a page at a time when there are many: the ones on air marked. */}
        <TablePicker
          tables={view.tables}
          table={table}
          onAir={(number) => Boolean(broadcast.boardOf(number)?.current)}
          onChoose={chooseTable}
        />

        {view.readOnly && (
          <p
            role="status"
            className="flex items-start gap-2 rounded-xl border border-tertiary-400/30 bg-tertiary-500/10 px-4 py-3 text-sm text-tertiary-100"
          >
            <Lock className="mt-0.5 size-4 shrink-0 text-tertiary-300" aria-hidden="true" />
            <span className="flex-1">
              <span className="font-display font-semibold text-white">Solo lectura.</span> La
              suscripción del organizador no está activa: la transmisión se puede ver, pero no
              cambiar ni llevar el marcador.
            </span>
          </p>
        )}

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

        {broadcast.saved && (
          <SavedNotice saved={broadcast.saved} onClose={broadcast.dismissSaved} />
        )}

        {!board ? (
          <EmptyState
            icon={Tv}
            photo={sportPhoto(data.settings.sport)}
            title={`La mesa ${String(table)} no se transmite`}
            text="Al transmitirla obtiene su marcador en vivo y se cargan sus partidos programados, uno tras otro. Sus resultados se guardan en el torneo."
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
                onDesign={() => {
                  setDesigning(true);
                }}
              />
              <RefereeLink
                key={`referee-${String(table)}`}
                table={table}
                code={board.refereeCode}
                closedAfter={view.refereeClosedAfter ?? null}
                onRenew={() => act(() => broadcastApi.renewRefereeCode(slug, table))}
                onRemove={() => act(() => broadcastApi.removeRefereeCode(slug, table))}
                onRenewAll={broadcast.renewAllRefereeLinks}
              />
            </div>
            <StopTable
              key={`stop-${String(table)}`}
              table={table}
              board={board}
              onStop={() => broadcast.stopTable(table)}
            />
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
                    photo={sportPhoto(data.settings.sport)}
                    title="Sin partido al aire"
                    text="Carga el siguiente partido programado, escribe uno a mano o corrige uno de Terminados."
                  />
                )}
              </section>
              <aside className="flex flex-col gap-8 lg:border-l lg:border-white/10 lg:pl-8">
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
                <PlayedMatches
                  key={`played-${String(table)}`}
                  items={played}
                  onAir={endedOnAir?.id ?? null}
                  busy={loading}
                  playing={playing}
                  onResume={resume}
                />
              </aside>
            </div>
          </>
        )}
      </div>

      <OverlayEditor
        open={designing}
        design={fullDesign(view.overlay)}
        sport={data.settings.sport}
        onClose={() => {
          setDesigning(false);
        }}
        onSave={broadcast.saveOverlay}
      />
    </>
  );
}
