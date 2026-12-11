import { Shuffle, TriangleAlert } from 'lucide-react';
import {
  isTeam,
  participantName,
  type Scoring,
  type TieCriterion,
  type TieDetail,
} from '../../api/types.ts';

const DECIDED_BY: Record<TieCriterion, string> = {
  matchPoints: 'Desempatado por los puntos de los partidos entre ellos.',
  sets: 'Desempatado por el cociente de sets entre ellos.',
  subSets: 'Desempatado por el cociente de sets de los partidos entre ellos.',
  points: 'Desempatado por el cociente de puntos entre ellos.',
  draw: 'Los criterios entre ellos daban igual: el orden se definió por sorteo.',
  unresolved:
    'Sin resolver: los criterios entre ellos dan igual. Hay que definir el orden por sorteo.',
};

/** In Equipos the "sets" of a tie are the encounters' matches. */
const TEAM_DECIDED_BY: Partial<Record<TieCriterion, string>> = {
  matchPoints: 'Desempatado por los puntos de los encuentros entre ellos.',
  sets: 'Desempatado por el cociente de partidos entre ellos.',
};

/** Won/lost ratio as shown on scoresheets ("1.667"); "∞" when nothing was lost. */
function ratio(won: number, lost: number): string {
  return lost === 0 ? '∞' : (won / lost).toFixed(3);
}

/**
 * Explains how a tie of 3+ players was resolved, using only the matches between them. When
 * nothing breaks it, the organizer sets the order of the draw (`onDefineOrder`).
 */
export function TieBreakPanel({
  tie,
  scoring,
  onDefineOrder,
}: {
  tie: TieDetail;
  scoring: Scoring;
  /** Opens the order of the draw (left out when it can't change, e.g. knockout started). */
  onDefineOrder?: () => void;
}) {
  const unresolved = tie.decidedBy === 'unresolved';
  const byDraw = unresolved || tie.decidedBy === 'draw';
  // Without set points (final score only) there is no point ratio.
  const withPoints = scoring === 'points';
  // Equipos: matches of the encounters, then their sets, then points.
  const teams = tie.players.some((entry) => isTeam(entry.row.player));
  const title =
    tie.players.length === 3 ? 'Triple empate' : `Empate de ${String(tie.players.length)}`;

  return (
    <div className="mx-5 mb-3 rounded-xl border border-tertiary-500/40 bg-tertiary-500/10 p-4">
      <p className="flex items-center gap-2 font-display text-sm font-semibold text-tertiary-300">
        <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
        {title} a {tie.points} pts
      </p>
      <p className="mt-1 text-xs text-neutral-400">
        {teams ? (
          <>
            Se calcula solo con los encuentros entre los empatados (los encuentros contra los demás
            del grupo no cuentan): puntos → cociente de partidos (ganados ÷ perdidos) → cociente de
            sets
            {withPoints ? ' → cociente de puntos' : ''}.
          </>
        ) : (
          <>
            Se calcula solo con los partidos entre los empatados (los partidos contra los demás del
            grupo no cuentan): puntos → cociente de sets (ganados ÷ perdidos)
            {withPoints ? ' → cociente de puntos' : ''}.
          </>
        )}
      </p>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-xs">
          <caption className="sr-only">
            Resultados entre los {teams ? 'equipos' : 'jugadores'} empatados
          </caption>
          <thead>
            <tr className="font-display text-neutral-500">
              <th scope="col" className="pb-1 text-left font-medium">
                {teams ? 'Equipo' : 'Jugador'}
              </th>
              <th scope="col" className="pb-1 text-center font-medium">
                Pts
              </th>
              <th scope="col" className="pb-1 text-center font-medium">
                {teams ? 'Partidos' : 'Sets'}
              </th>
              <th scope="col" className="pb-1 text-center font-medium">
                Cociente
              </th>
              {teams && (
                <>
                  <th scope="col" className="pb-1 text-center font-medium">
                    Sets
                  </th>
                  <th scope="col" className="pb-1 text-center font-medium">
                    Cociente
                  </th>
                </>
              )}
              {withPoints && (
                <>
                  <th scope="col" className="pb-1 text-center font-medium">
                    Puntos
                  </th>
                  <th scope="col" className="pb-1 text-center font-medium">
                    Cociente
                  </th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {tie.players.map((entry, index) => (
              <tr key={entry.row.player.id} className="border-t border-tertiary-500/20">
                <th scope="row" className="py-1.5 pr-2 text-left font-normal text-neutral-100">
                  <span className="mr-1.5 font-display text-tertiary-300">
                    {unresolved ? '=' : `${String(index + 1)}.º`}
                  </span>
                  {participantName(entry.row.player)}
                </th>
                <td className="py-1.5 text-center text-neutral-200">{entry.matchPoints}</td>
                <td className="py-1.5 text-center text-neutral-300">
                  {entry.setsWon}-{entry.setsLost}
                </td>
                <td
                  className={`py-1.5 text-center ${
                    tie.decidedBy === 'sets' ? 'font-semibold text-white' : 'text-neutral-400'
                  }`}
                >
                  {ratio(entry.setsWon, entry.setsLost)}
                </td>
                {teams && (
                  <>
                    <td className="py-1.5 text-center text-neutral-300">
                      {entry.subSetsWon}-{entry.subSetsLost}
                    </td>
                    <td
                      className={`py-1.5 text-center ${
                        tie.decidedBy === 'subSets'
                          ? 'font-semibold text-white'
                          : 'text-neutral-400'
                      }`}
                    >
                      {ratio(entry.subSetsWon, entry.subSetsLost)}
                    </td>
                  </>
                )}
                {withPoints && (
                  <>
                    <td className="py-1.5 text-center text-neutral-300">
                      {entry.pointsWon}-{entry.pointsLost}
                    </td>
                    <td
                      className={`py-1.5 text-center ${
                        tie.decidedBy === 'points' ? 'font-semibold text-white' : 'text-neutral-400'
                      }`}
                    >
                      {ratio(entry.pointsWon, entry.pointsLost)}
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p
          className={`text-xs font-medium ${unresolved ? 'text-tertiary-300' : 'text-neutral-300'}`}
        >
          {(teams ? TEAM_DECIDED_BY[tie.decidedBy] : undefined) ?? DECIDED_BY[tie.decidedBy]}
        </p>
        {byDraw && onDefineOrder && (
          <button
            type="button"
            onClick={onDefineOrder}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-display text-xs font-semibold transition-colors ${
              unresolved
                ? 'bg-tertiary-500 text-neutral-950 hover:bg-tertiary-400'
                : 'border border-tertiary-500/50 text-tertiary-200 hover:bg-tertiary-500/10'
            }`}
          >
            <Shuffle className="size-3.5" aria-hidden="true" />
            {unresolved ? 'Definir orden del sorteo' : 'Cambiar orden del sorteo'}
          </button>
        )}
      </div>
    </div>
  );
}
