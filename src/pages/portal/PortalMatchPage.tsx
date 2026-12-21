import { ChevronRight, ExternalLink, SearchX } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  isTeam,
  playersOf,
  type EncounterGameView,
  type EncounterView,
  type MatchCard,
  type Player,
} from '../../api/types.ts';
import { sportPhotoFor } from '../../components/ui/photos.ts';
import {
  CARD_NAME,
  competitionLabel,
  scheduleText,
  setsText,
  sideOf,
} from '../../features/portal/format.ts';
import { MATCH_HERO } from '../../features/portal/heroTransition.ts';
import { playerPath, stageLink, tablePath, watchUrl } from '../../features/portal/links.ts';
import {
  tournamentMatches,
  type MatchSide,
  type PortalMatch,
} from '../../features/portal/matches.ts';
import {
  CardChip,
  CardMarks,
  LiveMark,
  PortalEmpty,
  PortalPhoto,
  PortalSection,
  ScoreTile,
} from '../../features/portal/PortalParts.tsx';
import { usePortal } from '../../features/portal/usePortal.ts';

/** A side in the match's header: its name and league, its cards, and the sets (or matches) it won. */
function HeaderSide({
  side,
  cards,
  sets,
  started,
  winner,
  loser,
}: {
  side: MatchSide;
  cards: MatchCard[];
  sets: number;
  started: boolean;
  winner: boolean;
  loser: boolean;
}) {
  const named = 'participant' in side ? sideOf(side.participant) : null;
  return (
    <div className="flex items-center gap-3">
      <span className={`min-w-0 flex-1 ${loser ? 'opacity-70' : ''}`}>
        {named ? (
          <>
            <span className="block font-poster text-2xl leading-none tracking-normal break-words uppercase sm:text-3xl sm:tracking-tight">
              {named.name}
            </span>
            {named.code && <span className="block text-xs text-white/75">{named.code}</span>}
            {cards.length > 0 && (
              <span className="mt-1.5 block">
                <CardMarks cards={cards} size="md" />
              </span>
            )}
          </>
        ) : (
          <span className="text-base text-white/75 italic">{'note' in side ? side.note : ''}</span>
        )}
      </span>
      {started && <ScoreTile value={sets} size="lg" tone={winner ? 'win' : 'light'} label="Sets" />}
    </div>
  );
}

/** The sets one by one: each side's points, the set's winner in bold. */
function SetsTable({ match }: { match: PortalMatch }) {
  const sets = match.result.sets.filter(
    (set): set is [number, number] => set[0] !== null && set[1] !== null,
  );
  if (sets.length === 0) return null;
  const names = match.sides.map((side) =>
    'participant' in side ? sideOf(side.participant).name : side.note,
  );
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
                <th key={index} scope="col" className="w-12 py-2 text-center font-medium">
                  Set {index + 1}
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
                    className={`py-2.5 text-center tabular-nums ${
                      set[side] > set[side === 0 ? 1 : 0]
                        ? 'font-semibold text-court-ink'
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

/** The cards (and time-outs) given in the match: to whom and which. */
function CardsGiven({ match }: { match: PortalMatch }) {
  const given = ([0, 1] as const).flatMap((side) =>
    match.cards[side].map((card, index) => ({ side, card, index })),
  );
  if (given.length === 0) return null;
  const names = match.sides.map((side) =>
    'participant' in side ? sideOf(side.participant).name : side.note,
  );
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

/** The players of each side, each one to their page (a team's whole roster). */
function SidePlayers({ match, code }: { match: PortalMatch; code: string }) {
  const sides = match.sides.flatMap((side) =>
    'participant' in side ? [{ participant: side.participant }] : [],
  );
  if (sides.length === 0) return null;
  return (
    <PortalSection title="Jugadores">
      <div className="grid gap-3 sm:grid-cols-2">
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
                  <span className="min-w-0 flex-1 truncate font-medium text-court-ink">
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
 * both sides and the score, when and where it is played, a way to the table while it is on air,
 * its sets one by one (an encounter's matches), its players, and its group or bracket.
 */
export function PortalMatchPage() {
  const { key = '' } = useParams();
  const { code, data, liveTables, boards } = usePortal();
  const [tab, setTab] = useState<'marcador' | 'jugadores'>('marcador');
  const players = new Map(data.players.map((player) => [player.id, player]));
  const match = tournamentMatches(data.categories).find((candidate) => candidate.key === key);
  if (!match) {
    return (
      <PortalEmpty
        icon={SearchX}
        title="Este partido ya no está"
        text="Puede que los grupos o las llaves se hayan sorteado de nuevo."
      />
    );
  }

  const { summary } = match;
  const winner = summary.finished ? summary.winner : null;
  const table = liveTables.get(match.key);
  // The video of the table it is being played on, if that table has one.
  const youtube = boards.find((board) => board.table === table)?.youtube ?? null;
  const when = scheduleText(match.schedule);
  const stage = stageLink(code, match);
  const status =
    table !== undefined
      ? null
      : summary.finished
        ? 'Terminado'
        : summary.started
          ? 'En juego'
          : 'Por jugar';

  return (
    <div className="flex flex-col gap-8">
      {/* The row tapped grows into it (heroTransition). */}
      <header
        style={{ viewTransitionName: MATCH_HERO }}
        className="portal-hero relative isolate flex flex-col gap-4 overflow-hidden rounded-2xl border border-court-line p-5 text-white sm:p-6"
      >
        <PortalPhoto src={sportPhotoFor(data.settings.sport, code)} />
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-linear-to-br from-court-bg/60 via-court-bg/80 to-court-bg"
        />
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,rgb(47_91_255/0.3),transparent_60%)]"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-white/80">
            {competitionLabel(match.competition)} · {match.phase}
          </p>
          {table === undefined ? (
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                summary.finished ? 'bg-court-win text-white' : 'bg-white/15 text-white'
              }`}
            >
              {status}
            </span>
          ) : (
            <LiveMark inverse text={`En vivo · Mesa ${String(table)}`} />
          )}
        </div>
        <div className="flex flex-col gap-3">
          <HeaderSide
            side={match.sides[0]}
            cards={match.cards[0]}
            sets={summary.sets[0]}
            started={summary.started}
            winner={winner === 0}
            loser={winner === 1}
          />
          {!summary.started && (
            <span className="font-poster text-lg text-white/60" aria-hidden="true">
              vs
            </span>
          )}
          <HeaderSide
            side={match.sides[1]}
            cards={match.cards[1]}
            sets={summary.sets[1]}
            started={summary.started}
            winner={winner === 1}
            loser={winner === 0}
          />
        </div>
        {(when || summary.walkover) && (
          <p className="border-t border-white/15 pt-3 text-sm text-white/80">
            {summary.walkover ? 'Ganado por W.O.' : when}
          </p>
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
          {youtube && (
            <a
              href={watchUrl(youtube)}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 rounded-2xl bg-court-surface px-5 py-4 font-semibold text-court-accent ring-1 ring-court-line transition hover:bg-court-raise active:scale-[0.98]"
            >
              <ExternalLink className="size-4" aria-hidden="true" />
              Ver en YouTube
            </a>
          )}
        </div>
      )}

      <div className="flex flex-col gap-5">
        <div
          role="tablist"
          aria-label="Del partido"
          className="flex gap-6 border-b border-court-line"
        >
          {(
            [
              ['marcador', match.encounter ? 'Partidos' : 'Sets'],
              ['jugadores', 'Jugadores'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => {
                setTab(id);
              }}
              className={`relative -mb-px border-b-2 pb-3 text-sm font-semibold transition-colors ${
                tab === id
                  ? 'border-court-ball text-court-ink'
                  : 'border-transparent text-court-muted hover:text-court-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div role="tabpanel" className="flex flex-col gap-8">
          {tab === 'jugadores' ? (
            <SidePlayers match={match} code={code} />
          ) : match.encounter ? (
            <EncounterGames encounter={match.encounter} players={players} />
          ) : summary.started ? (
            <SetsTable match={match} />
          ) : (
            <p className="rounded-2xl bg-court-surface/50 ring-1 ring-court-line ring-inset px-4 py-8 text-center text-sm text-court-muted">
              Los sets aparecen aquí cuando empiece el partido.
            </p>
          )}
          {tab === 'marcador' && <CardsGiven match={match} />}
        </div>
      </div>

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
  );
}
