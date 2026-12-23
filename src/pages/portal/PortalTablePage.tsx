import { ChevronRight, Radio } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useLiveBoard } from '../../features/live/useLiveBoard.ts';
import { keyLabel, matchKeyOf } from '../../features/portal/format.ts';
import { matchPath, stageLink } from '../../features/portal/links.ts';
import { byWhen, tournamentMatches } from '../../features/portal/matches.ts';
import { MatchList } from '../../features/portal/MatchList.tsx';
import { LiveCourt } from '../../features/portal/LiveCourt.tsx';
import { LiveMark, PortalEmpty, PortalSection } from '../../features/portal/PortalParts.tsx';
import { ScoreMoment } from '../../features/portal/ScoreMoment.tsx';
import { usePortal } from '../../features/portal/usePortal.ts';
import { watchState } from '../../features/portal/watch.ts';
import { WatchButton } from '../../features/portal/WatchButton.tsx';

/**
 * A table's own page (opened from its card in Inicio or En vivo, or from a match on air): its
 * scoreboard on the table, point by point (by the table's stream), its video (the first way out,
 * in YouTube's red), the way to the match and its group or bracket, and the matches the program
 * puts on this table (or loaded on it).
 */
export function PortalTablePage() {
  const { table: param = '' } = useParams();
  const { code, data, boards, liveTables } = usePortal();
  const table = Number(param);
  const board = boards.find((candidate) => candidate.table === table);
  const live = useLiveBoard(board?.code ?? null);
  const view = live.status === 'live' ? live.board : board;
  const current = view?.current ?? null;

  const matches = tournamentMatches(data.categories);
  const currentKey = current?.reference ? matchKeyOf(current.reference) : null;
  const currentMatch = matches.find((match) => match.key === currentKey);
  const loaded = new Set((view?.loaded ?? []).map(matchKeyOf));
  const onTable = matches
    .filter((match) => match.schedule?.table === table || loaded.has(match.key))
    .filter((match) => match !== currentMatch)
    .toSorted(byWhen);
  const coming = onTable.filter((match) => !match.summary.finished);
  const played = onTable.filter((match) => match.summary.finished).reverse();
  const status = !current
    ? null
    : current.state.finished
      ? 'Terminado'
      : current.state.started
        ? 'live'
        : 'Por empezar';

  return (
    <div className="flex flex-col gap-8">
      {view ? (
        <article className="overflow-hidden rounded-2xl border border-court-line bg-linear-to-b from-court-raise to-court-surface shadow-[0_24px_60px_-30px_rgb(47_91_255/0.45)]">
          <header className="relative flex flex-wrap items-center justify-between gap-x-3 gap-y-1 overflow-hidden bg-court-raise px-5 py-3">
            {current && <ScoreMoment match={current} big />}
            <span className="flex min-w-0 items-baseline gap-3">
              <h2 className="shrink-0 font-poster text-3xl tracking-tight text-court-ink uppercase">
                Mesa {view.table}
              </h2>
              {current && (
                <span className="truncate text-sm text-court-muted">
                  {keyLabel(current.competition)} · {current.phase}
                </span>
              )}
            </span>
            {status === 'live' ? (
              <LiveMark text="En juego" />
            ) : (
              status && <span className="text-sm font-semibold text-court-muted">{status}</span>
            )}
          </header>
          {current ? (
            <LiveCourt match={current} />
          ) : (
            <p className="px-5 py-8 text-sm text-court-muted">Sin partido en este momento.</p>
          )}
          {(currentMatch ?? view.youtube) && (
            <div className="flex flex-wrap gap-2 border-t border-court-line px-5 py-3">
              {view.youtube && <WatchButton video={view.youtube} state={watchState(current)} />}
              {currentMatch && (
                <>
                  <Link
                    to={matchPath(code, currentMatch.key)}
                    className="inline-flex items-center gap-1 rounded-full bg-court-surface px-4 py-2 text-sm font-semibold text-court-accent ring-1 ring-court-line transition hover:bg-court-raise active:scale-[0.97]"
                  >
                    Ver el partido
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to={stageLink(code, currentMatch)}
                    className="inline-flex items-center gap-1 rounded-full bg-court-surface px-4 py-2 text-sm font-semibold text-court-accent ring-1 ring-court-line transition hover:bg-court-raise active:scale-[0.97]"
                  >
                    {currentMatch.groupIndex === null
                      ? 'Ver en las llaves'
                      : `Ver el ${currentMatch.phase}`}
                  </Link>
                </>
              )}
            </div>
          )}
        </article>
      ) : (
        <PortalEmpty
          icon={Radio}
          title={`La mesa ${param} no tiene marcador en vivo`}
          text="Abajo están los partidos que el programa pone en esta mesa."
        />
      )}

      {coming.length > 0 && (
        <PortalSection title="Próximos en esta mesa">
          <MatchList matches={coming} liveTables={liveTables} showDay columns="lg" limit={6} />
        </PortalSection>
      )}

      {played.length > 0 && (
        <PortalSection title="Ya jugados en esta mesa">
          <MatchList matches={played} liveTables={liveTables} showDay columns="lg" limit={6} />
        </PortalSection>
      )}
    </div>
  );
}
