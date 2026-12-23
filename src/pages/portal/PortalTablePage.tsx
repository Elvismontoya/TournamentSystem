import { Check, ChevronRight, ExternalLink, Radio } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import type { LiveMatchView, Side } from '../../api/broadcast.ts';
import { useLiveBoard } from '../../features/live/useLiveBoard.ts';
import { keyLabel, matchKeyOf } from '../../features/portal/format.ts';
import { matchPath, stageLink, watchUrl } from '../../features/portal/links.ts';
import { byWhen, tournamentMatches } from '../../features/portal/matches.ts';
import { MatchList } from '../../features/portal/MatchList.tsx';
import {
  CardMarks,
  LiveMark,
  PortalEmpty,
  PortalSection,
  ScoreTile,
} from '../../features/portal/PortalParts.tsx';
import { ScoreMoment } from '../../features/portal/ScoreMoment.tsx';
import { useRiseCount } from '../../features/portal/useChangeCount.ts';
import { usePortal } from '../../features/portal/usePortal.ts';

/**
 * A side on the big scoreboard: who serves, the name, every set's points, sets and points. A
 * point won lights the side up for a moment, and the numbers that change drop in; the winner's
 * side stays green (filling from the left when the match ends in front of you).
 */
function BoardSide({ match, side }: { match: LiveMatchView; side: Side }) {
  const { state } = match;
  const other: Side = side === 0 ? 1 : 0;
  const won = state.finished && state.winner === side;
  const serving = !state.finished && state.server?.side === side;
  const total = state.sets.reduce((sum, set) => sum + set[side], 0) + state.points[side];
  const scored = useRiseCount(total);
  const ended = useRiseCount(state.finished ? 1 : 0);
  return (
    <div className="relative isolate flex items-center gap-3 py-3 sm:gap-4">
      {won && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 -inset-x-3 -z-20 rounded-xl bg-court-win-soft ${ended > 0 ? 'win-sweep' : ''}`}
        />
      )}
      {scored > 0 && (
        <span
          key={scored}
          aria-hidden="true"
          className="point-flash pointer-events-none absolute inset-y-0 -inset-x-3 -z-10 rounded-xl"
        />
      )}
      <span
        aria-label={serving ? 'Saca' : undefined}
        className={`size-3 shrink-0 rounded-full ${serving ? 'bg-court-ball' : 'bg-court-line'}`}
      />
      <span className="min-w-0 flex-1">
        <span className="block font-poster text-2xl leading-none tracking-normal break-words text-court-ink uppercase sm:text-4xl sm:tracking-tight">
          {match.players[side].join(' / ')}
        </span>
        <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
          {match.delegations?.[side] && (
            <span className="text-xs text-court-muted">{match.delegations[side]}</span>
          )}
          <CardMarks cards={state.cards[side]} size="md" />
          {state.sets.length > 0 && (
            <span className="flex gap-1" aria-label="Sets jugados">
              {state.sets.map((set, index) => (
                <span
                  key={index}
                  className={`min-w-7 rounded bg-court-bg px-1 text-center text-sm tabular-nums ${
                    set[side] > set[other] ? 'font-semibold text-court-ink' : 'text-court-muted'
                  }`}
                >
                  {set[side]}
                </span>
              ))}
            </span>
          )}
        </span>
      </span>
      {won && <Check className="size-6 shrink-0 text-court-win-text" aria-label="Ganó" />}
      <ScoreTile
        value={state.setsWon[side]}
        size="lg"
        tone={won ? 'win' : 'blue'}
        label="Sets"
        live
      />
      {!state.finished && (
        <ScoreTile value={state.points[side]} size="lg" tone="ball" label="Puntos" live />
      )}
    </div>
  );
}

/**
 * A table's own page (opened from its card in Inicio or En vivo, or from a match on air): its
 * scoreboard big, point by point (by the table's stream), its video, the way to the match and
 * its group or bracket, and the matches the program puts on this table (or loaded on it).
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
          <header className="relative flex items-center justify-between gap-2 overflow-hidden bg-linear-to-r from-court-deep via-court-blue to-court-deep px-5 py-3 text-white">
            {current && <ScoreMoment match={current} big />}
            <h2 className="font-poster text-3xl tracking-tight uppercase">Mesa {view.table}</h2>
            {status === 'live' ? (
              <LiveMark inverse text="En juego" />
            ) : (
              status && <span className="text-sm font-semibold text-white/80">{status}</span>
            )}
          </header>
          {current ? (
            <div className="flex flex-col px-5 pt-4 pb-2">
              <p className="text-sm text-court-muted">
                {keyLabel(current.competition)} · {current.phase}
              </p>
              {current.teams && current.encounterScore && (
                <p className="mt-1 font-semibold text-court-ink">
                  {current.teams[0]}{' '}
                  <span className="tabular-nums">
                    {current.encounterScore[0]}–{current.encounterScore[1]}
                  </span>{' '}
                  {current.teams[1]}
                </p>
              )}
              {/* What the tiles count, over them. */}
              <div
                aria-hidden="true"
                className="mt-3 flex justify-end gap-3 text-[11px] font-semibold text-court-muted sm:gap-4"
              >
                <span className="w-14 text-center">Sets</span>
                {!current.state.finished && <span className="w-14 text-center">Puntos</span>}
              </div>
              <div className="divide-y divide-court-line">
                <BoardSide match={current} side={0} />
                <BoardSide match={current} side={1} />
              </div>
            </div>
          ) : (
            <p className="px-5 py-8 text-sm text-court-muted">Sin partido en este momento.</p>
          )}
          {(currentMatch ?? view.youtube) && (
            <div className="flex flex-wrap gap-2 border-t border-court-line px-5 py-3">
              {currentMatch && (
                <>
                  <Link
                    to={matchPath(code, currentMatch.key)}
                    className="inline-flex items-center gap-1 rounded-full bg-court-blue px-4 py-2 text-sm font-semibold text-white hover:bg-court-blue/85 transition active:scale-[0.97]"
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
              {view.youtube && (
                <a
                  href={watchUrl(view.youtube)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-court-surface px-4 py-2 text-sm font-semibold text-court-accent ring-1 ring-court-line transition hover:bg-court-raise active:scale-[0.97]"
                >
                  <ExternalLink className="size-4" aria-hidden="true" />
                  Ver en YouTube
                </a>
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
