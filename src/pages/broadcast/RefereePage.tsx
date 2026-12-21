import { Link2Off, RotateCw, ServerCrash, SkipForward, TriangleAlert, Tv, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { refereeApi, type LiveMatchInput } from '../../api/broadcast.ts';
import { Badge } from '../../components/ui/Badge.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import { Loader } from '../../components/ui/Loader.tsx';
import { RefereeTouchpad } from '../../features/broadcast/RefereeTouchpad.tsx';
import { SavedNotice } from '../../features/broadcast/SavedNotice.tsx';
import { scoreboardActions } from '../../features/broadcast/scoreboardActions.ts';
import { tableQueue } from '../../features/broadcast/tableQueue.ts';
import { useReferee, type Referee } from '../../features/broadcast/useReferee.ts';
import { useLiveBoard } from '../../features/live/useLiveBoard.ts';
import { usePageTitle } from '../../layouts/usePageTitle.ts';

/** A queued match as the referee reads it: "Ana vs Eva". */
const matchLabel = (match: LiveMatchInput) =>
  match.players.map((side) => side.join(' / ')).join(' vs ');

/**
 * The table's referee (the tablet or phone at the table), by the table's referee link, without
 * logging in: only this table's match, on its touchpad (the order of serve, points, cards,
 * sets, W.O., the names) and the next match of its queue. Not the links, the YouTube video, nor
 * other tables.
 */
export function RefereePage() {
  const { code = '' } = useParams();
  usePageTitle();
  const state = useReferee(code);

  return (
    <main className="min-h-svh bg-neutral-950 px-3 py-4 text-neutral-100 sm:px-6 sm:py-6">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
        {state.status === 'loading' && (
          <div className="grid min-h-[70svh] place-items-center">
            <Loader size="lg" label="Cargando la mesa…" />
          </div>
        )}
        {state.status === 'gone' && (
          <EmptyState
            icon={Link2Off}
            title="Este enlace ya no funciona"
            text={
              state.message.includes('terminó')
                ? 'El torneo ya terminó, así que el enlace de árbitro dejó de funcionar.'
                : 'Lo cambiaron, lo desactivaron o no existe. Pide el nuevo enlace de árbitro a quien lleva la transmisión.'
            }
          />
        )}
        {state.status === 'error' && (
          <EmptyState
            icon={ServerCrash}
            title="No se pudo cargar la mesa"
            text={state.message}
            photo={false}
          >
            <Button variant="soft" onClick={state.retry}>
              <RotateCw className="size-4" aria-hidden="true" />
              Reintentar
            </Button>
          </EmptyState>
        )}
        {state.status === 'ready' && <RefereeTable code={code} referee={state.referee} />}
      </div>
    </main>
  );
}

function RefereeTable({ code, referee }: { code: string; referee: Referee }) {
  const { board, data, act, receive, reload } = referee;
  const table = board.table;

  // Changes made from the broadcast's panel (a match loaded) show up here as they happen.
  const live = useLiveBoard(board.code);
  useEffect(() => {
    if (live.status === 'live') receive(live.board);
    // Its public code changed: read the scoreboard again for the new one.
    if (live.status === 'gone') reload();
  }, [live, receive, reload]);
  const offline = live.status === 'live' && !live.online;

  const queue = tableQueue(data, table, board.loaded);
  const next = queue.at(0);
  // One match loaded at a time (a double tap doesn't load two).
  const [loading, setLoading] = useState(false);
  const load = (match: LiveMatchInput) => {
    if (loading) return;
    setLoading(true);
    void act(() => refereeApi.loadMatch(code, match)).then(() => {
      setLoading(false);
      referee.refreshTournament();
    });
  };

  const actions = scoreboardActions(
    {
      addEvent: (event) => refereeApi.addEvent(code, event),
      setServe: (serve) => refereeApi.setServe(code, serve),
      nextSet: (auto) => refereeApi.nextSet(code, auto),
      removeCard: (side, card) => refereeApi.removeCard(code, side, card),
      rename: (names) => refereeApi.renameMatch(code, names),
    },
    act,
  );

  return (
    <>
      <header className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-neutral-400">{board.tournament}</p>
          <h1 className="font-display text-2xl font-semibold tracking-[-0.025em] text-white">
            Mesa {table}
          </h1>
        </div>
        {offline ? (
          <Badge tone="neutral">Sin conexión</Badge>
        ) : (
          <Badge tone="primary">Árbitro</Badge>
        )}
      </header>

      {referee.actionError && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span className="flex-1">{referee.actionError}</span>
          <button
            type="button"
            onClick={referee.dismissActionError}
            aria-label="Cerrar aviso"
            className="rounded p-0.5 text-red-300 hover:bg-red-500/20"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </p>
      )}

      {referee.saved && <SavedNotice saved={referee.saved} onClose={referee.dismissSaved} />}

      {board.current ? (
        <RefereeTouchpad
          key={board.current.id}
          match={board.current}
          actions={actions}
          next={
            next
              ? {
                  label: matchLabel(next.input),
                  load: () => {
                    load(next.input);
                  },
                }
              : null
          }
        />
      ) : (
        <EmptyState
          icon={Tv}
          title="Sin partido en la mesa"
          text={
            next
              ? `El siguiente programado en esta mesa: ${matchLabel(next.input)}.`
              : 'No hay partidos programados en esta mesa. Espera a que la transmisión cargue uno.'
          }
        >
          {next && (
            <Button
              disabled={loading}
              onClick={() => {
                load(next.input);
              }}
            >
              <SkipForward className="size-4" aria-hidden="true" />
              Cargar partido
            </Button>
          )}
        </EmptyState>
      )}

      <p className="text-center text-xs text-neutral-500">
        Los partidos de la programación guardan su resultado en el torneo al cerrar cada set; los
        escritos a mano solo salen en la transmisión.
      </p>
    </>
  );
}
