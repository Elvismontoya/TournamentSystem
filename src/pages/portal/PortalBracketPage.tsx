import { ChevronDown, LayoutGrid, Network } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { publicPath } from '../../api/public.ts';
import {
  groupsOnly,
  type CategoryView,
  type Entrant,
  type KnockoutMatchView,
  type MatchCard,
  type RankingEntry,
} from '../../api/types.ts';
import { CompetitionBar } from '../../features/portal/CompetitionBar.tsx';
import { scheduleText, setsText, sideOf } from '../../features/portal/format.ts';
import { matchPath, scrollToSpot } from '../../features/portal/links.ts';
import {
  CardMarks,
  PortalEmpty,
  PortalSection,
  ScoreTile,
  SideName,
} from '../../features/portal/PortalParts.tsx';
import { PortalTrophy } from '../../features/portal/PortalTrophy.tsx';
import { PrintDrawLinks } from '../../features/portal/PrintDrawLinks.tsx';
import { filterChip } from '../../features/portal/filterChip.ts';
import { useCenterChosen } from '../../features/portal/useCenterChosen.ts';
import { useCompetition, usePortal } from '../../features/portal/usePortal.ts';

/** One side of a bracket match: who (or a bye, or not known yet), their cards and the sets they won. */
function EntrantRow({
  entrant,
  cards,
  sets,
  started,
  winner,
  loser,
  live,
}: {
  entrant: Entrant;
  cards: MatchCard[];
  sets: number;
  started: boolean;
  winner: boolean;
  loser: boolean;
  /** On air: on the table's blue (no winner yet). */
  live: boolean;
}) {
  return (
    <div
      className={`flex min-h-11 items-center gap-2 px-3 py-2 text-sm ${
        winner && !live ? 'bg-court-win-soft' : ''
      }`}
    >
      <span className="flex min-w-0 flex-1 items-center gap-1.5">
        {entrant.kind === 'player' ? (
          <SideName {...sideOf(entrant.player)} strong={winner} muted={loser} />
        ) : (
          <span className="text-court-muted italic">
            {entrant.kind === 'bye' ? 'Pasa directo' : 'Por definir'}
          </span>
        )}
        <CardMarks cards={cards} />
      </span>
      {started && <ScoreTile value={sets} size="sm" tone={winner ? 'win' : 'light'} />}
    </div>
  );
}

/**
 * A match of the bracket: over its two sides, how it is (the table on air, its sets, or when
 * and where); on air, in the table's blue. A bye is a low card of one line: who goes on without
 * playing (their name where the other cards have theirs). A played one (both sides known) opens the match's own page; the one opened by a link
 * is marked.
 */
function BracketMatch({
  match,
  matchKey,
  to,
  table,
  marked,
  title,
}: {
  match: KnockoutMatchView;
  matchKey: string;
  /** The match's page (null: a bye, nothing to show). */
  to: string | null;
  table: number | undefined;
  marked: boolean;
  title?: string;
}) {
  const { summary } = match;
  const winner = summary.finished ? summary.winner : null;
  // A bye: the other side goes on without playing.
  const passes = match.advances.kind === 'player' && !match.playable;
  const goesOn = (side: 0 | 1) =>
    winner === side || (passes && match.entrants[side].kind === 'player');
  const detail = setsText(match.result, summary) ?? scheduleText(match.schedule);
  const live = table !== undefined;
  const bye = passes ? match.entrants.find((entrant) => entrant.kind === 'player') : undefined;
  const frame = `flex flex-col overflow-hidden rounded-xl border ${
    marked
      ? 'border-court-ball bg-court-surface ring-2 ring-court-ball/40'
      : live
        ? 'border-court-blue bg-linear-to-b from-court-blue to-court-deep text-white'
        : 'court-card'
  }`;
  if (bye?.kind === 'player') {
    return (
      <div data-spot={matchKey} className={frame}>
        <div className="flex min-h-11 items-center gap-2 px-3 py-2 text-sm">
          <span className="flex min-w-0 flex-1 items-center gap-1.5">
            <SideName {...sideOf(bye.player)} strong />
          </span>
          <span className="shrink-0 text-xs text-court-muted">Pasa directo</span>
        </div>
      </div>
    );
  }
  const body = (
    <>
      {title && (
        <p className="border-b border-court-line px-3 py-1.5 text-xs font-semibold text-court-muted">
          {title}
        </p>
      )}
      {/* How it is, over the names (nothing when there is nothing to say yet). */}
      {(live || detail) && (
        <p
          className={`flex items-center gap-1.5 px-3 pt-2 text-xs ${
            live ? 'font-semibold text-white' : 'text-court-muted'
          }`}
        >
          {live ? (
            <>
              <span className="live-blink size-1.5 shrink-0 rounded-full bg-white" />
              En vivo · Mesa {table}
            </>
          ) : (
            detail
          )}
        </p>
      )}
      <EntrantRow
        entrant={match.entrants[0]}
        cards={match.cards[0].map(({ card }) => card)}
        sets={summary.sets[0]}
        started={summary.started}
        winner={goesOn(0)}
        loser={winner === 1}
        live={live}
      />
      <div className={`h-px ${live ? 'bg-white/20' : 'bg-court-line'}`} />
      <EntrantRow
        entrant={match.entrants[1]}
        cards={match.cards[1].map(({ card }) => card)}
        sets={summary.sets[1]}
        started={summary.started}
        winner={goesOn(1)}
        loser={winner === 0}
        live={live}
      />
    </>
  );
  return to === null ? (
    <div data-spot={matchKey} className={frame}>
      {body}
    </div>
  ) : (
    <Link
      to={to}
      data-spot={matchKey}
      className={`${frame} transition hover:border-court-accent/60 active:scale-[0.98] focus-visible:border-court-blue`}
    >
      {body}
    </Link>
  );
}

/** Places shown at first in the final ranking (and everyone sharing the last of them). */
const RANKING_SHOWN = 8;

/** The podium's medals: gold, silver and bronze (both third places). */
const MEDALS: Partial<Record<number, string>> = {
  1: 'bg-court-gold text-court-ink',
  2: 'bg-court-silver text-court-ink',
  3: 'bg-court-bronze text-court-ink',
};

/** The final ranking: each place (shared ones "5 a 8", the podium with its medal) and how far they went. */
function Ranking({ ranking }: { ranking: RankingEntry[] }) {
  // Each name whole, its league under it (a phone has no room for both on one line).
  // The first places; the rest on request (a big competition ranks dozens).
  const [all, setAll] = useState(false);
  const shown = all ? ranking : ranking.filter((entry) => entry.position <= RANKING_SHOWN);
  const hidden = ranking.length - shown.length;
  return (
    <PortalSection title="Clasificación final">
      <ol className="divide-y divide-court-line overflow-hidden court-card rounded-2xl border">
        {shown.map((entry) => (
          <li key={entry.player.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
            <span className="w-12 shrink-0">
              <span
                className={`inline-grid h-7 min-w-7 place-items-center rounded-full px-1.5 font-poster text-base tabular-nums ${
                  MEDALS[entry.position] ?? 'text-court-ink'
                }`}
              >
                {entry.until === undefined
                  ? entry.position
                  : `${String(entry.position)}-${String(entry.until)}`}
              </span>
            </span>
            <span className="min-w-0 flex-1">
              <SideName {...sideOf(entry.player)} strong={entry.position === 1} stacked />
            </span>
            <span className="shrink-0 text-xs text-court-muted">{entry.reached}</span>
          </li>
        ))}
        {hidden > 0 && (
          <li>
            <button
              type="button"
              onClick={() => {
                setAll(true);
              }}
              className="flex w-full items-center justify-center gap-1.5 px-4 py-3 text-sm font-semibold text-court-accent hover:bg-court-raise active:bg-court-raise"
            >
              Ver toda la clasificación ({hidden} más)
              <ChevronDown className="size-4" aria-hidden="true" />
            </button>
          </li>
        )}
      </ol>
    </PortalSection>
  );
}

/** The round to show first on a phone: the first one still being played, else the last. */
function firstOpenRound(rounds: KnockoutMatchView[][]): number {
  const open = rounds.findIndex((matches) =>
    matches.some((match) => match.playable && !match.summary.finished),
  );
  return open === -1 ? rounds.length - 1 : open;
}

/** The round of a bracket's match key ("U15 · Femenino|k|2|0" → 2, "…|k|t|0" → third). */
function roundOfKey(key: string | null, competition: string): number | 'third' | null {
  const parts = key?.split('|') ?? [];
  if (parts.length !== 4 || parts[0] !== competition || parts[1] !== 'k') return null;
  if (parts[2] === 't') return 'third';
  const round = Number(parts[2]);
  return Number.isInteger(round) ? round : null;
}

/**
 * The bracket of a competition: rounds in columns (one at a time on a phone). A link to one of
 * its matches (`?m=`) shows its round, scrolls to it and marks it.
 */
function Bracket({
  code,
  competition,
  liveTables,
  opened,
}: {
  code: string;
  competition: CategoryView;
  liveTables: Map<string, number>;
  /** The key of the match a link opened, if any. */
  opened: string | null;
}) {
  const knockout = competition.knockout;
  // The round chosen on a phone, for this competition (another one starts at its own).
  const [chosen, setChosen] = useState<{ competition: string; round: number | 'third' } | null>(
    null,
  );
  const hasBracket = knockout !== null;
  const selectedKey =
    chosen?.competition === competition.name
      ? chosen.round
      : (roundOfKey(opened, competition.name) ?? 'open');
  const roundTabs = useCenterChosen<HTMLDivElement>(`${competition.name}|${String(selectedKey)}`);
  useEffect(() => {
    if (opened !== null && hasBracket) scrollToSpot(opened);
  }, [opened, hasBracket]);
  if (!knockout) return null;
  const { rounds, thirdPlace } = knockout;
  const linked = roundOfKey(opened, competition.name);
  const selected =
    chosen?.competition === competition.name ? chosen.round : (linked ?? firstOpenRound(rounds));
  const keyOf = (match: KnockoutMatchView, third = false) =>
    `${competition.name}|k|${third ? 't' : String(match.round)}|${String(match.index)}`;
  const matchProps = (match: KnockoutMatchView, third = false) => {
    const key = keyOf(match, third);
    return {
      match,
      matchKey: key,
      to: match.entrants.some((entrant) => entrant.kind === 'bye') ? null : matchPath(code, key),
      table: liveTables.get(key),
      marked: key === opened,
    };
  };
  const tabs: { id: number | 'third'; label: string }[] = [
    ...rounds.map((matches, index) => ({ id: index, label: matches[0]?.roundName ?? '' })),
    ...(thirdPlace ? [{ id: 'third' as const, label: '3.er puesto' }] : []),
  ];

  return (
    <div className="flex flex-col gap-4">
      <div
        ref={roundTabs}
        role="tablist"
        aria-label="Rondas"
        className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] lg:hidden"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected === tab.id}
            onClick={() => {
              setChosen({ competition: competition.name, round: tab.id });
            }}
            className={filterChip(selected === tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto pb-2">
        <div
          className="flex flex-col lg:grid lg:gap-x-6 lg:gap-y-2"
          style={{ gridTemplateColumns: `repeat(${String(rounds.length)}, minmax(12.5rem, 1fr))` }}
        >
          {rounds.map((matches, index) => {
            // Two by two (each pair goes on to one match of the next round), joined by a line.
            const last = index === rounds.length - 1;
            const pairs = last
              ? matches.map((match) => [match])
              : matches.flatMap((_, at) => (at % 2 === 0 ? [matches.slice(at, at + 2)] : []));
            return (
              <div
                key={index}
                className={`${selected === index ? 'flex' : 'hidden'} flex-col lg:flex`}
              >
                <h3 className="hidden pb-1.5 text-sm font-semibold text-court-muted lg:block">
                  {matches[0]?.roundName}
                </h3>
                <div className="flex flex-1 flex-col max-lg:gap-5">
                  {pairs.map((pair, at) => {
                    // Where the pair meets: the next round's match (on a phone, under it).
                    const next = last ? undefined : rounds[index + 1]?.[at];
                    const meet = next && [
                      rounds[index + 1].length > 1
                        ? `${next.roundName} ${String(at + 1)}`
                        : next.roundName,
                      scheduleText(next.schedule),
                    ];
                    return (
                      <div key={pair[0]?.index} className="flex flex-1 flex-col">
                        {/* Each match in an exact half of the pair, centred in it: the lines
                            between rounds (index.css, bracket-*) meet them in the middle,
                            whatever each card's height. */}
                        <div
                          className={`relative flex flex-1 flex-col ${
                            pair.length === 2 ? 'bracket-pair max-lg:pr-4' : ''
                          }`}
                        >
                          {pair.length === 2 && (
                            <span
                              aria-hidden="true"
                              className="absolute top-1/4 right-0 bottom-1/4 w-3 rounded-r-lg border-2 border-l-0 border-court-line lg:hidden"
                            />
                          )}
                          {pair.map((match) => (
                            <div
                              key={match.index}
                              className={`flex flex-1 flex-col justify-center py-1.5 lg:min-h-34 ${
                                index > 0 ? 'bracket-in' : ''
                              }`}
                            >
                              <BracketMatch {...matchProps(match)} />
                            </div>
                          ))}
                        </div>
                        {meet && pair.length === 2 && (
                          <p className="text-sm text-court-muted lg:hidden">
                            Se cruzan en {meet.filter(Boolean).join(' · ')}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
          {thirdPlace && (
            // Under the final on a computer; its own tab on a phone.
            <div
              className={`${selected === 'third' ? 'block' : 'hidden'} lg:block lg:pt-3`}
              style={{ gridColumnStart: rounds.length }}
            >
              <BracketMatch {...matchProps(thirdPlace, true)} title="3.er puesto" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Llaves of a tournament's public page: the competition chosen, its champion once decided, its
 * bracket as drawn with every result, and its final ranking. Competitions decided in groups
 * point to them.
 */
export function PortalBracketPage() {
  const portal = usePortal();
  // Those decided in groups alone (one group, «Grupos sucesivos») have no bracket.
  const { competition, competitions, choose } = useCompetition(
    portal,
    (entry) => !groupsOnly(entry),
  );
  const [params] = useSearchParams();
  if (!competition) {
    if (portal.competitions.length === 0) {
      return <PortalEmpty icon={Network} title="Todavía no hay competencias" />;
    }
    return (
      <PortalEmpty
        icon={LayoutGrid}
        title="Este torneo no tiene llaves"
        text="Sus competencias se definen en grupos: la tabla da las posiciones."
      >
        <Link
          to={`${publicPath(portal.code)}/grupos`}
          className="rounded-full bg-court-blue px-4 py-2 text-sm font-semibold text-white hover:bg-court-blue/85 transition active:scale-[0.97]"
        >
          Ver los grupos
        </Link>
      </PortalEmpty>
    );
  }

  let body;
  if (!competition.knockout) {
    body = (
      <PortalEmpty
        icon={Network}
        title="Las llaves todavía no se han sorteado"
        text={
          competition.direct
            ? 'Se sortean con las parejas (o equipos) inscritos.'
            : 'Se sortean cuando terminen los grupos.'
        }
      />
    );
  } else {
    body = (
      <Bracket
        code={portal.code}
        competition={competition}
        liveTables={portal.liveTables}
        opened={params.get('m')}
      />
    );
  }

  const champion = competition.champion ? sideOf(competition.champion) : null;
  return (
    <div className="flex flex-col gap-5">
      <CompetitionBar competitions={competitions} current={competition} onChoose={choose} />
      {competition.knockout && (
        <PrintDrawLinks
          code={portal.code}
          sheet="llaves"
          competition={competition.name}
          drawn={portal.data.categories.filter((entry) => entry.knockout).length}
        />
      )}
      {champion && (
        <div className="relative isolate flex items-center gap-3 overflow-hidden rounded-2xl bg-court-deep py-2 pr-5 pl-2 text-white sm:gap-4">
          {/* A warm light behind the trophy. */}
          <span
            aria-hidden="true"
            className="absolute -top-10 -left-10 -z-10 size-44 rounded-full bg-[radial-gradient(circle,rgb(242_97_12/0.35),transparent_70%)] blur-xl"
          />
          <span className="relative block size-20 shrink-0 sm:size-24">
            <PortalTrophy className="absolute inset-0 size-full" />
          </span>
          <span className="min-w-0">
            <span className="block text-xs text-white/75">Campeón</span>
            <span className="block font-poster text-2xl leading-tight tracking-normal text-balance break-words uppercase sm:text-3xl sm:tracking-tight">
              {champion.name}
            </span>
            {champion.code && <span className="block text-xs text-white/75">{champion.code}</span>}
          </span>
        </div>
      )}
      {body}
      {competition.ranking && competition.ranking.length > 0 && (
        <Ranking ranking={competition.ranking} />
      )}
    </div>
  );
}
