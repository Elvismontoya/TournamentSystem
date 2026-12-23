import { ChevronRight, SearchX } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import type { LiveMatchView } from '../../api/broadcast.ts';
import {
  isTeam,
  playersOf,
  type EncounterGameView,
  type EncounterView,
  type MatchCard,
  type Player,
} from '../../api/types.ts';
import { useLiveBoard } from '../../features/live/useLiveBoard.ts';
import { CourtSurface } from '../../features/portal/CourtSurface.tsx';
import {
  CARD_NAME,
  competitionLabel,
  matchKeyOf,
  scheduleText,
  setsText,
  sideOf,
} from '../../features/portal/format.ts';
import { MATCH_HERO } from '../../features/portal/heroTransition.ts';
import { playerPath, stageLink, tablePath } from '../../features/portal/links.ts';
import { watchState } from '../../features/portal/watch.ts';
import { WatchButton } from '../../features/portal/WatchButton.tsx';
import {
  tournamentMatches,
  type MatchSide,
  type PortalMatch,
} from '../../features/portal/matches.ts';
import { LiveCourt } from '../../features/portal/LiveCourt.tsx';
import {
  CardChip,
  CardMarks,
  LiveMark,
  PortalEmpty,
  PortalSection,
  ScoreTile,
} from '../../features/portal/PortalParts.tsx';
import { ScoreMoment } from '../../features/portal/ScoreMoment.tsx';
import { usePortal } from '../../features/portal/usePortal.ts';

/** What a side of a match is called (or its place in the bracket, when not known yet). */
function sideLabel(side: MatchSide): string {
  return 'participant' in side ? sideOf(side.participant).name : side.note;
}

/** A W.O.: the side that didn't show up (as the result says; else the one that didn't win). */
function absentSide(match: PortalMatch): 0 | 1 | null {
  const { summary, result } = match;
  if (!summary.walkover) return null;
  if (result.walkover !== undefined) return result.walkover;
  if (summary.winner === null) return null;
  return summary.winner === 0 ? 1 : 0;
}

/**
 * One half of the table when the match isn't on air (to be played, or over): the sets (an
 * encounter's matches) the side won large, and under them who, their league and their cards;
 * the winner marked, the side that didn't show up said.
 */
function StillSide({
  side,
  cards,
  sets,
  started,
  winner,
  loser,
  absent,
}: {
  side: MatchSide;
  cards: MatchCard[];
  sets: number;
  started: boolean;
  winner: boolean;
  loser: boolean;
  absent: boolean;
}) {
  const named = 'participant' in side ? sideOf(side.participant) : null;
  return (
    <div
      className={`row-span-2 grid grid-rows-subgrid justify-items-center gap-3 px-4 text-center sm:px-8 ${
        started ? 'pt-8 pb-7 sm:pt-10 sm:pb-9' : 'py-8 sm:py-10'
      }`}
    >
      {started ? (
        <span
          aria-label={`Sets: ${String(sets)}`}
          className={`self-end font-poster text-8xl leading-none tabular-nums sm:text-9xl ${
            loser ? 'text-court-muted' : 'text-court-ink'
          }`}
        >
          {sets}
        </span>
      ) : (
        <span />
      )}
      <span className="flex min-w-0 flex-col items-center gap-1.5">
        {named ? (
          <span
            className={`font-display text-lg leading-tight font-semibold tracking-[-0.015em] text-balance break-words sm:text-2xl ${
              loser ? 'text-court-muted' : 'text-court-ink'
            }`}
          >
            {named.name}
          </span>
        ) : (
          <span className="text-base text-court-muted italic">{sideLabel(side)}</span>
        )}
        <span className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm">
          {named?.code && <span className="text-court-muted">{named.code}</span>}
          {winner && (
            <span className="rounded-full bg-court-win px-2.5 py-0.5 text-xs font-semibold text-white">
              Ganó
            </span>
          )}
          {absent && (
            <span className="rounded-full bg-court-line px-2.5 py-0.5 text-xs font-semibold text-court-ink">
              No se presentó
            </span>
          )}
          <CardMarks cards={cards} size="md" />
        </span>
      </span>
    </div>
  );
}

/**
 * The match on the table when it isn't on air: the same table as the live one, without its
 * blue (to be played, or over), and under it the sets one after another; a W.O. says who didn't
 * show up, and that so there are no sets.
 */
function StillCourt({ match }: { match: PortalMatch }) {
  const { summary, result } = match;
  const winner = summary.finished ? summary.winner : null;
  const absent = absentSide(match);
  const sets = result.sets.filter(
    (set): set is [number, number] => set[0] !== null && set[1] !== null,
  );
  const scored = summary.started && !summary.walkover;
  return (
    <div className="flex flex-col">
      <CourtSurface tone="quiet" className="grid grid-cols-2 grid-rows-[auto_auto]">
        {([0, 1] as const).map((side) => (
          <StillSide
            key={side}
            side={match.sides[side]}
            cards={match.cards[side]}
            sets={summary.sets[side]}
            started={scored}
            winner={winner === side}
            loser={winner !== null && winner !== side}
            absent={absent === side}
          />
        ))}
      </CourtSurface>
      {(scored || summary.walkover) && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 sm:px-5">
          {summary.walkover ? (
            <span className="text-sm text-court-muted">
              {absent === null
                ? 'Ganado por W.O.: no se jugó, así que no tiene sets.'
                : `Ganado por W.O.: ${sideLabel(match.sides[absent])} no se presentó, así que no se jugó y no tiene sets.`}
            </span>
          ) : (
            <>
              <span className="flex items-baseline gap-2">
                <span className="text-sm text-court-muted">
                  {match.encounter ? 'Partidos' : 'Sets'}
                </span>
                <span className="font-poster text-3xl leading-none text-court-ink tabular-nums">
                  {summary.sets[0]} – {summary.sets[1]}
                </span>
              </span>
              {!match.encounter && sets.length > 0 && (
                <span
                  className="flex flex-wrap gap-x-3 gap-y-1 text-sm tabular-nums"
                  aria-label="Sets jugados"
                >
                  {sets.map((set, index) => (
                    <span key={index} className="text-court-ink">
                      {set[0]}–{set[1]}
                    </span>
                  ))}
                </span>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * The sets one by one: each side's points, the set's winner in bold. On air (`live`): the
 * table's own count, with the set being played last, its column in blue.
 */
function SetsTable({ match, live }: { match: PortalMatch; live: LiveMatchView | null }) {
  const { sets, current } = setsShown(match, live);
  if (sets.length === 0) return null;
  const names = match.sides.map(sideLabel);
  return (
    <PortalSection title="Sets">
      <div className="overflow-x-auto court-card rounded-2xl border">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-court-muted">
              <th scope="col" className="py-2 pl-4 text-left font-medium">
                <span className="sr-only">Lado</span>
              </th>
              {sets.map((_, index) => (
                <th
                  key={index}
                  scope="col"
                  className={`w-12 py-2 text-center font-medium ${
                    index === current ? 'bg-court-blue text-white' : ''
                  }`}
                >
                  {index === current ? (
                    <>
                      <span className="sr-only">En juego: </span>Set {index + 1}
                    </>
                  ) : (
                    `Set ${String(index + 1)}`
                  )}
                </th>
              ))}
              <th className="w-3" aria-hidden="true" />
            </tr>
          </thead>
          <tbody>
            {([0, 1] as const).map((side) => (
              <tr key={side} className="border-t border-court-line">
                <th
                  scope="row"
                  className="max-w-0 truncate py-2.5 pl-4 text-left font-normal text-court-ink"
                >
                  {names[side]}
                </th>
                {sets.map((set, index) => (
                  <td
                    key={index}
                    className={`py-2.5 text-center font-poster text-xl leading-none tabular-nums ${
                      index === current
                        ? 'bg-court-blue text-white'
                        : set[side] > set[side === 0 ? 1 : 0]
                          ? 'text-court-ink'
                          : 'text-court-muted'
                    }`}
                  >
                    {set[side]}
                  </td>
                ))}
                <td />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PortalSection>
  );
}

/**
 * The sets SetsTable shows: the ones played (on air, the table's), and the one being played last
 * (`current`, its index; -1 when none is).
 */
function setsShown(
  match: PortalMatch,
  live: LiveMatchView | null,
): { sets: [number, number][]; current: number } {
  const playing = live && live.state.started && !live.state.finished ? live.state.points : null;
  const done = live
    ? live.state.sets
    : match.result.sets.filter(
        (set): set is [number, number] => set[0] !== null && set[1] !== null,
      );
  const sets = playing ? [...done, playing] : done;
  return { sets, current: playing ? sets.length - 1 : -1 };
}

/** The cards (and time-outs) given in the match: to whom and which. */
function CardsGiven({ match }: { match: PortalMatch }) {
  const given = ([0, 1] as const).flatMap((side) =>
    match.cards[side].map((card, index) => ({ side, card, index })),
  );
  if (given.length === 0) return null;
  const names = match.sides.map(sideLabel);
  return (
    <PortalSection title="Tarjetas">
      <ul className="divide-y divide-court-line overflow-hidden court-card rounded-2xl border">
        {given.map(({ side, card, index }) => (
          <li
            key={`${String(side)}-${String(index)}`}
            className="flex items-center gap-3 px-4 py-2.5"
          >
            <CardChip card={card} size="md" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm text-court-ink">{names[side]}</span>
              <span className="block text-xs text-court-muted">{CARD_NAME[card]}</span>
            </span>
          </li>
        ))}
      </ul>
    </PortalSection>
  );
}

/** Who plays a side of an encounter's match: their names, or its place on the sheet ("A"). */
function gameSide(game: EncounterGameView, side: 0 | 1, players: Map<string, Player>): string {
  const ids = game.players[side];
  const names = ids?.map((id) => players.get(id)?.name).filter((name) => name !== undefined);
  return names && names.length > 0 ? names.join(' / ') : game.labels[side];
}

/** Equipos: the encounter's matches, each with who plays it and how it went. */
function EncounterGames({
  encounter,
  players,
}: {
  encounter: EncounterView;
  players: Map<string, Player>;
}) {
  return (
    <PortalSection title="Partidos del encuentro">
      <ol className="divide-y divide-court-line overflow-hidden court-card rounded-2xl border">
        {encounter.games.map((game) => {
          const { summary } = game;
          const winner = summary.finished ? summary.winner : null;
          const detail = game.skipped
            ? 'No se jugó: el encuentro ya estaba decidido'
            : (setsText(game.result, summary) ?? (summary.started ? 'En juego' : 'Por jugar'));
          return (
            <li key={game.index} className="flex items-center gap-3 px-4 py-3">
              <span className="w-6 shrink-0 font-poster text-lg text-court-muted tabular-nums">
                {game.index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs text-court-muted">
                  {game.doubles ? 'Dobles' : 'Individual'} · {game.labels[0]} vs {game.labels[1]}
                </span>
                {([0, 1] as const).map((side) => (
                  <span
                    key={side}
                    className={`block truncate text-sm ${
                      winner === side
                        ? 'font-semibold text-court-ink'
                        : winner === null
                          ? 'text-court-ink'
                          : 'text-court-muted'
                    }`}
                  >
                    {gameSide(game, side, players)}
                    {game.cards[side].length > 0 && (
                      <span className="ml-1.5 inline-flex align-middle">
                        <CardMarks cards={game.cards[side].map(({ card }) => card)} />
                      </span>
                    )}
                  </span>
                ))}
                <span className="mt-0.5 block text-xs text-court-muted">{detail}</span>
              </span>
              {summary.started && !game.skipped && (
                <span className="flex shrink-0 flex-col gap-1">
                  <ScoreTile
                    value={summary.sets[0]}
                    size="sm"
                    tone={winner === 0 ? 'win' : 'light'}
                  />
                  <ScoreTile
                    value={summary.sets[1]}
                    size="sm"
                    tone={winner === 1 ? 'win' : 'light'}
                  />
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </PortalSection>
  );
}

/**
 * The players of each side, each one to their page (a team's whole roster). `aside`: beside the
 * match's sections on a computer, one side under the other.
 */
function SidePlayers({ match, code, aside }: { match: PortalMatch; code: string; aside: boolean }) {
  const sides = match.sides.flatMap((side) =>
    'participant' in side ? [{ participant: side.participant }] : [],
  );
  if (sides.length === 0) return null;
  return (
    <PortalSection title="Jugadores">
      <div className={`grid gap-3 sm:grid-cols-2 ${aside ? 'lg:grid-cols-1' : ''}`}>
        {sides.map(({ participant }) => (
          <ul
            key={participant.id}
            aria-label={isTeam(participant) ? participant.name : undefined}
            className="divide-y divide-court-line overflow-hidden court-card rounded-2xl border"
          >
            {isTeam(participant) && (
              <li className="px-4 py-2 text-xs font-semibold text-court-muted">
                {participant.name}
              </li>
            )}
            {playersOf(participant).map((player) => (
              <li key={player.id}>
                <Link
                  to={playerPath(code, player.id)}
                  className="group flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-court-raise active:bg-court-raise"
                >
                  <span className="grid h-7 min-w-7 shrink-0 place-items-center rounded-md bg-court-bg px-1 font-poster text-sm text-court-ink tabular-nums">
                    {player.bib}
                  </span>
                  <span className="min-w-0 flex-1 font-medium text-pretty break-words text-court-ink">
                    {player.name}
                  </span>
                  <ChevronRight
                    className="size-4 shrink-0 text-court-muted transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </PortalSection>
  );
}

/**
 * A match's own page (opened from Programación, a group, the bracket, a player's page or a table):
 * both sides on the table, the score (point by point while it is on air, by the table's stream),
 * when and where it is played, a way to the table while it is on air, its sets one by one (an
 * encounter's matches), its cards, its players, and its group or bracket.
 */
export function PortalMatchPage() {
  const { key = '' } = useParams();
  const { code, data, liveTables, boards } = usePortal();
  const players = new Map(data.players.map((player) => [player.id, player]));
  const match = tournamentMatches(data.categories).find((candidate) => candidate.key === key);
  const table = match ? liveTables.get(match.key) : undefined;
  // The table it is being played on: its scoreboard, as the table's page follows it.
  const board = table === undefined ? undefined : boards.find((each) => each.table === table);
  const live = useLiveBoard(board?.code ?? null);
  if (!match) {
    return (
      <PortalEmpty
        icon={SearchX}
        title="Este partido ya no está"
        text="Puede que los grupos o las llaves se hayan sorteado de nuevo."
      />
    );
  }

  const view = live.status === 'live' ? live.board : board;
  const current = view?.current ?? null;
  const onAir = current?.reference && matchKeyOf(current.reference) === match.key ? current : null;
  const { summary } = match;
  // The video of the table it is being played on, if that table has one.
  const youtube = view?.youtube ?? null;
  const when = scheduleText(match.schedule);
  const stage = stageLink(code, match);
  const status = summary.finished ? 'Terminado' : summary.started ? 'En juego' : 'Por jugar';
  // Whether the main column has anything (else the players take the whole width).
  const hasSets = (summary.started || onAir !== null) && setsShown(match, onAir).sets.length > 0;
  const hasCards = match.cards[0].length > 0 || match.cards[1].length > 0;
  const hasMain = match.encounter !== null || hasSets || hasCards;

  return (
    <div className="flex flex-col gap-8">
      {/* The row tapped grows into it (heroTransition). */}
      <header
        style={{ viewTransitionName: MATCH_HERO }}
        className="portal-hero flex flex-col overflow-hidden court-card rounded-2xl border"
      >
        <div className="relative flex flex-wrap items-center justify-between gap-2 overflow-hidden bg-court-raise px-5 py-3">
          {onAir && <ScoreMoment match={onAir} big />}
          <p className="text-sm text-court-muted">
            {competitionLabel(match.competition)} · {match.phase}
          </p>
          {table === undefined ? (
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                summary.finished ? 'bg-court-win text-white' : 'bg-court-line text-court-ink'
              }`}
            >
              {status}
            </span>
          ) : (
            <LiveMark text={`En vivo · Mesa ${String(table)}`} />
          )}
        </div>
        {onAir ? <LiveCourt match={onAir} /> : <StillCourt match={match} />}
        {when && !onAir && (
          <p className="border-t border-court-line px-5 py-3 text-sm text-court-muted">{when}</p>
        )}
      </header>

      {table !== undefined && (
        <div className="-mt-4 flex flex-col gap-2 sm:flex-row">
          <Link
            to={tablePath(code, table)}
            className="group flex flex-1 items-center gap-3 rounded-2xl bg-court-ball-deep px-5 py-4 text-white transition hover:bg-court-ball-deep/90 active:scale-[0.98]"
          >
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Se está jugando en la Mesa {table}</span>
              <span className="block text-sm text-white/85">Míralo punto a punto</span>
            </span>
            <ChevronRight
              className="size-5 shrink-0 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
          {youtube && <WatchButton video={youtube} state={watchState(current)} size="lg" />}
        </div>
      )}

      {/* Its sections one after another (on a computer, the players beside them). */}
      <div
        className={`grid grid-cols-[minmax(0,1fr)] gap-8 ${
          hasMain ? 'lg:grid-cols-[minmax(0,1fr)_22rem]' : ''
        }`}
      >
        {hasMain && (
          <div className="flex flex-col gap-8">
            {match.encounter ? (
              <EncounterGames encounter={match.encounter} players={players} />
            ) : (
              hasSets && <SetsTable match={match} live={onAir} />
            )}
            <CardsGiven match={match} />
          </div>
        )}
        <div className="flex flex-col gap-8">
          <SidePlayers match={match} code={code} aside={hasMain} />
          <Link
            to={stage}
            className="group flex items-center gap-3 court-card rounded-2xl border px-4 py-3.5 transition hover:border-court-blue/50 active:scale-[0.985]"
          >
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-court-ink">
                {match.groupIndex === null ? 'Ver en las llaves' : `Ver el ${match.phase}`}
              </span>
              <span className="block text-xs text-court-muted">
                {match.groupIndex === null
                  ? 'El cuadro con todos sus resultados'
                  : 'Su tabla y todos sus partidos'}
              </span>
            </span>
            <ChevronRight
              className="size-5 shrink-0 text-court-muted transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>
      </div>
    </div>
  );
}
