import { ChevronRight, UserX } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { categoriesOf, playersOf, type Participant, type Player } from '../../api/types.ts';
import { competitionLabel } from '../../features/portal/format.ts';
import { groupLink } from '../../features/portal/links.ts';
import { byWhen, playsMatch, tournamentMatches } from '../../features/portal/matches.ts';
import { MatchRow } from '../../features/portal/MatchRow.tsx';
import { ROW_CARD, ROW_COLUMNS } from '../../features/portal/rowColumns.ts';
import { PortalEmpty, PortalSection } from '../../features/portal/PortalParts.tsx';
import { usePortal } from '../../features/portal/usePortal.ts';

const hasPlayer = (participant: Participant, player: Player) =>
  playersOf(participant).some((member) => member.id === player.id);

/**
 * A player's page in a tournament (found with «¿Dónde juegas?»): who they are, what they play
 * (Individual categories, pairs, team), their next match, where they are in each group, and
 * every match of theirs by time, with its table and result.
 */
export function PortalPlayerPage() {
  const { playerId = '' } = useParams();
  const { data, code, liveTables } = usePortal();
  const player = data.players.find((candidate) => candidate.id === playerId);
  if (!player) {
    return <PortalEmpty icon={UserX} title="Este jugador no está en el torneo" />;
  }

  const matches = tournamentMatches(data.categories)
    .filter((match) => playsMatch(match, player.id))
    .toSorted(byWhen);
  const next = matches.find((match) => !match.summary.finished);
  const pairs = data.pairs.filter((pair) => hasPlayer(pair, player));
  const teams = data.teams.filter((team) => hasPlayer(team, player));
  const plays = [
    ...(player.modalities.individual
      ? categoriesOf(player).map((category) => `Individual ${category}`)
      : []),
    ...pairs.map((pair) => {
      const partner = pair.members.find((member) => member.id !== player.id);
      const modality = pair.modality === 'Dobles mixtos' ? 'Mixtos' : 'Dobles';
      return `${modality} ${pair.category} con ${partner?.name ?? '—'}`;
    }),
    ...teams.map((team) => `Equipos ${team.category} · ${team.name}`),
  ];
  // Where they are in each group they play (their place, played and won).
  const standings = data.categories.flatMap((competition) =>
    (competition.groupStage?.groups ?? []).flatMap((group, groupIndex) =>
      group.table.rows
        .filter((row) => hasPlayer(row.player, player))
        .map((row) => ({ competition, group, groupIndex, row })),
    ),
  );
  const marked = (match: (typeof matches)[number]): [boolean, boolean] => [
    'participant' in match.sides[0] && hasPlayer(match.sides[0].participant, player),
    'participant' in match.sides[1] && hasPlayer(match.sides[1].participant, player),
  ];

  return (
    <div className="flex flex-col gap-8">
      <header className="flex items-start gap-4 rounded-2xl bg-court-deep p-5 text-white">
        <span className="grid h-12 min-w-12 shrink-0 place-items-center rounded-xl bg-white px-2 font-poster text-2xl text-court-bg tabular-nums">
          {player.bib}
        </span>
        <div className="min-w-0">
          <h2 className="font-poster text-3xl leading-none tracking-tight uppercase">
            {player.name}
          </h2>
          <p className="mt-1.5 text-sm text-white/80">
            {[player.delegation, player.category].filter(Boolean).join(' · ')}
          </p>
          {plays.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Juega">
              {plays.map((text) => (
                <li key={text} className="rounded-md bg-white/15 px-2 py-0.5 text-xs">
                  {text}
                </li>
              ))}
            </ul>
          )}
        </div>
      </header>

      {next && (
        <PortalSection title="Próximo partido">
          <ul className="overflow-hidden rounded-2xl border-2 border-court-ball/60 bg-court-surface">
            <MatchRow match={next} table={liveTables.get(next.key)} showDay marked={marked(next)} />
          </ul>
        </PortalSection>
      )}

      {standings.length > 0 && (
        <PortalSection title="En sus grupos">
          <div className={ROW_CARD}>
            <ul className={ROW_COLUMNS}>
              {standings.map(({ competition, group, groupIndex, row }) => (
                <li key={`${competition.name}-${group.name}`}>
                  <Link
                    to={groupLink(code, competition.name, groupIndex)}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-court-raise active:bg-court-raise"
                  >
                    <span className="flex w-12 shrink-0 flex-col items-center gap-0.5">
                      <span className="text-xs leading-tight text-court-muted">Puesto</span>
                      <span className="font-poster text-2xl leading-none text-court-ink tabular-nums">
                        {row.position}
                      </span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">
                        {competitionLabel(competition)} · Grupo {group.name}
                      </span>
                      <span className="block text-xs text-court-muted">
                        de {group.table.rows.length} · {row.played} jugados, {row.won} ganados ·{' '}
                        {row.points} pts
                      </span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-court-muted" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </PortalSection>
      )}

      <PortalSection title="Sus partidos">
        {matches.length === 0 ? (
          <PortalEmpty
            icon={UserX}
            title="Todavía no tiene partidos"
            text="Aparecerán cuando se sorteen sus grupos o sus llaves."
          />
        ) : (
          <div className={ROW_CARD}>
            <ul className={ROW_COLUMNS}>
              {matches.map((match) => (
                <MatchRow
                  key={match.key}
                  match={match}
                  table={liveTables.get(match.key)}
                  showDay
                  marked={marked(match)}
                />
              ))}
            </ul>
          </div>
        )}
      </PortalSection>
    </div>
  );
}
