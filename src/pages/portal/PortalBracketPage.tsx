import { LayoutGrid, Network, Trophy } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { publicPath } from '../../api/public.ts';
import {
  groupsOnly,
  type CategoryView,
  type Entrant,
  type KnockoutMatchView,
  type RankingEntry,
} from '../../api/types.ts';
import { CompetitionBar } from '../../features/portal/CompetitionBar.tsx';
import { scheduleText, setsText, sideOf } from '../../features/portal/format.ts';
import {
  LiveMark,
  PortalEmpty,
  PortalSection,
  ScoreTile,
  SideName,
} from '../../features/portal/PortalParts.tsx';
import { useCompetition, usePortal } from '../../features/portal/usePortal.ts';

/** One side of a bracket match: who (or a bye, or not known yet) and the sets they won. */
function EntrantRow({
  entrant,
  sets,
  started,
  winner,
  loser,
}: {
  entrant: Entrant;
  sets: number;
  started: boolean;
  winner: boolean;
  loser: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-2 px-3 py-2 text-sm ${winner ? 'bg-court-win-soft' : ''}`}
    >
      <span className="min-w-0 flex-1">
        {entrant.kind === 'player' ? (
          <SideName {...sideOf(entrant.player)} strong={winner} muted={loser} />
        ) : (
          <span className="text-court-muted italic">
            {entrant.kind === 'bye' ? 'Pasa directo' : 'Por definir'}
          </span>
        )}
      </span>
      {started && <ScoreTile value={sets} size="sm" tone={winner ? 'win' : 'light'} />}
    </div>
  );
}

/** A match of the bracket: its two sides, and its sets, schedule or table on air. */
function BracketMatch({
  match,
  table,
  title,
}: {
  match: KnockoutMatchView;
  table: number | undefined;
  title?: string;
}) {
  const { summary } = match;
  const winner = summary.finished ? summary.winner : null;
  // A bye: the other side goes on without playing.
  const passes = match.advances.kind === 'player' && !match.playable;
  const goesOn = (side: 0 | 1) =>
    winner === side || (passes && match.entrants[side].kind === 'player');
  const detail = setsText(match.result, summary) ?? scheduleText(match.schedule);
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-court-line bg-court-surface">
      {title && (
        <p className="border-b border-court-line px-3 py-1.5 text-xs font-semibold text-court-muted">
          {title}
        </p>
      )}
      <EntrantRow
        entrant={match.entrants[0]}
        sets={summary.sets[0]}
        started={summary.started}
        winner={goesOn(0)}
        loser={winner === 1}
      />
      <div className="h-px bg-court-line" />
      <EntrantRow
        entrant={match.entrants[1]}
        sets={summary.sets[1]}
        started={summary.started}
        winner={goesOn(1)}
        loser={winner === 0}
      />
      {(table !== undefined || detail) && (
        <div className="border-t border-court-line px-3 py-1.5 text-xs text-court-muted">
          {table === undefined ? detail : <LiveMark text={`En vivo · Mesa ${String(table)}`} />}
        </div>
      )}
    </div>
  );
}

/** The final ranking: each place (shared ones "5 a 8") and how far they went. */
function Ranking({ ranking }: { ranking: RankingEntry[] }) {
  return (
    <PortalSection title="Clasificación final">
      <ol className="divide-y divide-court-line overflow-hidden rounded-2xl border border-court-line bg-court-surface">
        {ranking.map((entry) => (
          <li key={entry.player.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
            <span
              className={`w-12 shrink-0 font-poster text-lg tabular-nums ${
                entry.position <= 3 ? 'text-court-ball' : 'text-court-deep'
              }`}
            >
              {entry.until === undefined
                ? entry.position
                : `${String(entry.position)}-${String(entry.until)}`}
            </span>
            <span className="min-w-0 flex-1">
              <SideName {...sideOf(entry.player)} strong={entry.position === 1} />
            </span>
            <span className="shrink-0 text-xs text-court-muted">{entry.reached}</span>
          </li>
        ))}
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

/** The bracket of a competition: rounds in columns (one at a time on a phone). */
function Bracket({
  competition,
  liveTables,
}: {
  competition: CategoryView;
  liveTables: Map<string, number>;
}) {
  const knockout = competition.knockout;
  // The round chosen on a phone, for this competition (another one starts at its own).
  const [chosen, setChosen] = useState<{ competition: string; round: number | 'third' } | null>(
    null,
  );
  if (!knockout) return null;
  const { rounds, thirdPlace } = knockout;
  const selected = chosen?.competition === competition.name ? chosen.round : firstOpenRound(rounds);
  const keyOf = (match: KnockoutMatchView, third = false) =>
    `${competition.name}|k|${third ? 't' : String(match.round)}|${String(match.index)}`;
  const tabs: { id: number | 'third'; label: string }[] = [
    ...rounds.map((matches, index) => ({ id: index, label: matches[0]?.roundName ?? '' })),
    ...(thirdPlace ? [{ id: 'third' as const, label: '3.er puesto' }] : []),
  ];

  return (
    <div className="flex flex-col gap-4">
      <div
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
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
              selected === tab.id
                ? 'bg-court-ink text-white'
                : 'bg-court-surface text-court-muted ring-1 ring-court-line'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto pb-2">
        <div
          className="flex flex-col lg:grid lg:gap-5"
          style={{ gridTemplateColumns: `repeat(${String(rounds.length)}, minmax(15rem, 1fr))` }}
        >
          {rounds.map((matches, index) => {
            const last = index === rounds.length - 1;
            return (
              <div
                key={index}
                className={`${selected === index ? 'flex' : 'hidden'} flex-col gap-3 lg:flex`}
              >
                <h3 className="hidden text-sm font-semibold text-court-muted lg:block">
                  {matches[0]?.roundName}
                </h3>
                <div className="flex flex-1 flex-col justify-around gap-3">
                  {matches.map((match) => (
                    <BracketMatch
                      key={match.index}
                      match={match}
                      table={liveTables.get(keyOf(match))}
                    />
                  ))}
                  {last && thirdPlace && (
                    <div className="hidden lg:block">
                      <BracketMatch
                        match={thirdPlace}
                        title="3.er puesto"
                        table={liveTables.get(keyOf(thirdPlace, true))}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          {thirdPlace && selected === 'third' && (
            <div className="lg:hidden">
              <BracketMatch match={thirdPlace} table={liveTables.get(keyOf(thirdPlace, true))} />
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
  const { competition, choose } = useCompetition(portal);
  if (!competition) {
    return <PortalEmpty icon={Network} title="Todavía no hay competencias" />;
  }
  const groupsTab = {
    pathname: `${publicPath(portal.code)}/grupos`,
    search: `?c=${encodeURIComponent(competition.name)}`,
  };

  let body;
  if (groupsOnly(competition)) {
    body = (
      <PortalEmpty
        icon={LayoutGrid}
        title="Esta competencia se define en grupos"
        text="No tiene llaves: la tabla del grupo final da las posiciones."
      >
        <Link
          to={groupsTab}
          className="rounded-full bg-court-blue px-4 py-2 text-sm font-semibold text-white hover:bg-court-deep"
        >
          Ver los grupos
        </Link>
      </PortalEmpty>
    );
  } else if (!competition.knockout) {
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
    body = <Bracket competition={competition} liveTables={portal.liveTables} />;
  }

  const champion = competition.champion ? sideOf(competition.champion) : null;
  return (
    <div className="flex flex-col gap-5">
      <CompetitionBar competitions={portal.competitions} current={competition} onChoose={choose} />
      {champion && (
        <div className="flex items-center gap-4 rounded-2xl bg-court-deep px-5 py-4 text-white">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-court-ball">
            <Trophy className="size-6" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-xs text-white/75">Campeón</span>
            <span className="block truncate font-poster text-2xl tracking-wide uppercase">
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
