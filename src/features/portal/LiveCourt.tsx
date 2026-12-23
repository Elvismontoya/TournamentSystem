import type { LiveMatchView, Side } from '../../api/broadcast.ts';
import { CourtSurface } from './CourtSurface.tsx';
import { CardMarks, SideGlow } from './PortalParts.tsx';
import { useBoardSide } from './useBoardSide.ts';
import { useChangeCount } from './useChangeCount.ts';

/**
 * One half of the table: the side's points in the set (its sets once the match is over) large,
 * and under them who plays, their league, their cards and whether they serve. A point won lights
 * the half up; the winner's half fills with green when the match ends in front of you.
 */
function CourtSide({ match, side }: { match: LiveMatchView; side: Side }) {
  const { state } = match;
  const { won, serving, scored, ended } = useBoardSide(match, side);
  const value = state.finished ? state.setsWon[side] : state.points[side];
  const changes = useChangeCount(value);
  const waiting = !state.started && !state.finished;
  const lost = state.finished && !won;
  return (
    <div className="relative isolate row-span-2 grid grid-rows-subgrid justify-items-center gap-3 px-4 pt-8 pb-7 text-center text-white sm:px-8 sm:pt-10 sm:pb-9">
      <SideGlow
        won={won}
        ended={ended}
        scored={scored}
        place="inset-2 sm:inset-3"
        winTone="bg-court-win/45"
      />
      <span
        aria-label={`${state.finished ? 'Sets' : 'Puntos'}: ${String(value)}`}
        className={`self-center font-poster text-8xl leading-none tabular-nums sm:text-9xl @4xl:text-[10rem] ${
          waiting || lost ? 'text-white/55' : 'text-white'
        }`}
      >
        <span key={changes} className={changes > 0 ? 'inline-block motion-safe:animate-score' : ''}>
          {value}
        </span>
      </span>
      <span className="flex min-w-0 flex-col items-center gap-1.5">
        <span
          className={`font-display text-lg leading-tight font-semibold tracking-[-0.015em] text-balance break-words sm:text-2xl @4xl:text-3xl ${
            lost ? 'text-white/70' : 'text-white'
          }`}
        >
          {match.players[side].map((player) => (
            <span key={player} className="block">
              {player}
            </span>
          ))}
        </span>
        <span className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm">
          {match.delegations?.[side] && (
            <span className="text-white/80">{match.delegations[side]}</span>
          )}
          {serving && (
            <span className="inline-flex items-center gap-1.5 font-semibold text-white">
              <span aria-hidden="true" className="size-2.5 rounded-full bg-white" />
              Saca
            </span>
          )}
          {won && (
            <span className="rounded-full bg-court-win px-2.5 py-0.5 text-xs font-semibold text-white">
              Ganó
            </span>
          )}
          <CardMarks cards={state.cards[side]} size="md" />
        </span>
      </span>
    </div>
  );
}

/** Where the match stands, said in words under the table. */
function matchStatus(match: LiveMatchView): string {
  const { state } = match;
  if (state.finished) return state.walkover ? 'Ganó por W.O.' : 'Terminado';
  if (!state.started) return 'Por empezar';
  return `Set ${String(state.sets.length + 1)} en juego`;
}

/**
 * The big live scoreboard on the table (a table tennis table seen from above): each side's points
 * on its half, and under it the sets, every finished set's score and where the match stands.
 * Equipos: the two teams and the encounter's score on top. On a wide screen the table keeps
 * about the proportions of a real one (never flatter than 5 by 2, by the width it gets), the
 * points centred in the room it leaves above the names.
 */
export function LiveCourt({ match }: { match: LiveMatchView }) {
  const { state } = match;
  return (
    <div className="@container flex flex-col">
      {match.teams && (
        <div className="flex items-center justify-center gap-3 border-b border-court-line bg-court-raise px-4 py-2.5 text-sm sm:gap-4">
          <span className="min-w-0 flex-1 text-right font-semibold text-balance text-court-ink">
            {match.teams[0]}
          </span>
          {match.encounterScore ? (
            <span
              aria-label={`Encuentro: ${String(match.encounterScore[0])} a ${String(match.encounterScore[1])}`}
              className="shrink-0 font-poster text-2xl leading-none text-court-ink tabular-nums"
            >
              {match.encounterScore[0]} – {match.encounterScore[1]}
            </span>
          ) : (
            <span className="shrink-0 text-court-muted">vs</span>
          )}
          <span className="min-w-0 flex-1 font-semibold text-balance text-court-ink">
            {match.teams[1]}
          </span>
        </div>
      )}
      <CourtSurface className="grid min-h-[40cqw] grid-cols-2 grid-rows-[1fr_auto]">
        <CourtSide match={match} side={0} />
        <CourtSide match={match} side={1} />
      </CourtSurface>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 sm:px-5">
        <span className="flex items-baseline gap-2">
          <span className="text-sm text-court-muted">Sets</span>
          <span className="font-poster text-3xl leading-none text-court-ink tabular-nums">
            {state.setsWon[0]} – {state.setsWon[1]}
          </span>
        </span>
        {state.sets.length > 0 && (
          <span
            className="flex flex-wrap gap-x-3 gap-y-1 text-sm tabular-nums"
            aria-label="Sets jugados"
          >
            {state.sets.map((set, index) => (
              <span key={index} className="text-court-ink">
                {set[0]}–{set[1]}
              </span>
            ))}
          </span>
        )}
        <span className="text-sm text-court-muted">{matchStatus(match)}</span>
      </div>
    </div>
  );
}
