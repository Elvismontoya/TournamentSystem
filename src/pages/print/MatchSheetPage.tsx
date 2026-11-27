import { useOutletContext, useParams } from 'react-router-dom';
import type { Player } from '../../api/types.ts';
import { entrantSource, matchNumber } from '../../features/print/printing.ts';
import type { Tournament } from '../../features/tournament/useTournament.ts';
import { Sheet } from './PrintLayout.tsx';

// Individual match score sheet (ITTF style), for a knockout match or a single group match:
// match ID, event, stage, date/time/table to fill in, a row per game, winner and signatures.

const cell = 'border border-black';
const MARKS = ['Serv', 'A', 'AR1', 'AR2', 'T.O'];

/** One side of the sheet: the player, or where they come from while unknown. */
export interface SheetSide {
  player: Player | null;
  /** Shown while the player isn't known ("1.º G3", "Ganador P5"). */
  from: string;
}

function Side({ side, label }: { side: SheetSide; label: string }) {
  const { player } = side;
  return (
    <div className="flex flex-col items-center justify-center gap-1 px-2 text-center">
      <p className="text-[9px] uppercase">{label}</p>
      {player ? (
        <>
          <p className="text-[10px]">Nr. {player.bib}</p>
          <p className="text-sm font-semibold">{player.name}</p>
          <p className="text-[9px] uppercase">{player.delegationCode ?? player.delegation}</p>
        </>
      ) : (
        <p className="text-sm font-semibold text-neutral-600">{side.from}</p>
      )}
      <div className={`${cell} mt-2 h-[12mm] w-[28mm]`} />
    </div>
  );
}

/** The sheet of one match. */
export function MatchSheet({
  event,
  matchId,
  stage,
  sides,
  bestOf,
  byPoints,
}: {
  /** "Open Nacional 2026 · Sub 19 · Femenino". */
  event: string;
  /** Number on the bracket (knockout) or "G1 · 1-3" (group). */
  matchId: string;
  /** "Cuartos de final · 2", "Grupo 1 · partido 1-3"… */
  stage: string;
  sides: [SheetSide, SheetSide];
  /** Best of N sets: one row per game. */
  bestOf: number;
  /** Points of each game (otherwise only the final score in sets). */
  byPoints: boolean;
}) {
  const games = Array.from({ length: bestOf }, (_, index) => index + 1);
  return (
    <Sheet>
      <table className="w-full border-collapse text-[11px]">
        <tbody>
          <tr>
            <td
              colSpan={4}
              className={`${cell} bg-neutral-200 py-1.5 text-center text-base font-bold`}
            >
              PLANILLA DE PARTIDO INDIVIDUAL
            </td>
            <td className={`${cell} bg-neutral-200 px-2 font-semibold`}>Match ID</td>
            <td className={`${cell} px-2 text-center text-lg font-bold`}>{matchId}</td>
          </tr>
          <tr>
            <td className={`${cell} bg-neutral-200 px-2 py-1 font-semibold`}>Evento</td>
            <td className={`${cell} px-2 font-semibold`}>{event}</td>
            <td className={`${cell} bg-neutral-200 px-2 font-semibold`}>Ronda</td>
            <td className={`${cell} px-2 font-semibold`}>{stage}</td>
            <td className={`${cell} px-2`}>Fecha / hora:</td>
            <td className={`${cell} w-[28mm] px-2`}>Mesa:</td>
          </tr>
        </tbody>
      </table>

      <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-stretch">
        <Side side={sides[0]} label="Jugador A" />
        <table className="border-collapse text-center text-[10px]">
          <thead>
            <tr>
              {MARKS.map((mark) => (
                <th key={`l-${mark}`} className={`${cell} w-[7mm] font-normal`}>
                  {mark}
                </th>
              ))}
              <th className={`${cell} w-[12mm]`} />
              <th className={`${cell} w-[12mm] bg-neutral-200`}>{byPoints ? 'Juegos' : 'Sets'}</th>
              <th className={`${cell} w-[12mm]`} />
              {MARKS.toReversed().map((mark) => (
                <th key={`r-${mark}`} className={`${cell} w-[7mm] font-normal`}>
                  {mark}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(byPoints ? games : [1]).map((game) => (
              <tr key={game} className="h-[7mm]">
                {MARKS.map((mark) => (
                  <td key={`l-${mark}`} className={cell} />
                ))}
                <td className={cell} />
                <td className={`${cell} bg-neutral-100 font-semibold`}>
                  {byPoints ? `${String(game)}.º` : 'Final'}
                </td>
                <td className={cell} />
                {MARKS.map((mark) => (
                  <td key={`r-${mark}`} className={cell} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <Side side={sides[1]} label="Jugador X" />
      </div>

      <table className="mt-4 w-full border-collapse text-[11px]">
        <tbody>
          <tr className="h-[10mm]">
            <td className={`${cell} w-[25mm] bg-neutral-200 px-2 font-semibold`}>Ganador</td>
            <td className={`${cell} px-2 align-top text-[8px]`}>Nr. / Nombre:</td>
          </tr>
        </tbody>
      </table>
      <div className="mt-3 grid grid-cols-2 gap-4 text-[11px]">
        {['Firma jugador A', 'Firma jugador X', 'Árbitro 1', 'Árbitro 2', 'Juez árbitro'].map(
          (label) => (
            <p key={label} className="border-b border-black pt-6 pb-1">
              {label}:
            </p>
          ),
        )}
      </div>
    </Sheet>
  );
}

/** Sheet of a knockout match: partido/:round/:matchIndex. */
export function MatchSheetPage() {
  const { view } = useOutletContext<Tournament>();
  const { round = '0', matchIndex = '0' } = useParams();
  const { knockout, settings } = view;
  const r = Number(round);
  const i = Number(matchIndex);
  const isThird = knockout !== null && r === knockout.rounds.length - 1 && i === 1;
  const match = isThird ? knockout.thirdPlace : knockout?.rounds[r]?.[i];
  if (!knockout || !match) return <p className="py-24 text-center">Ese partido no existe.</p>;

  const side = (index: 0 | 1): SheetSide => {
    const entrant = match.entrants[index];
    return {
      player: entrant.kind === 'player' ? entrant.player : null,
      from: entrantSource(knockout, r, i, index),
    };
  };
  return (
    <MatchSheet
      event={`${view.name} · ${view.category}`}
      matchId={String(matchNumber(knockout, r, i))}
      stage={isThird ? 'Tercer puesto' : `${match.roundName} · ${String(i + 1)}`}
      sides={[side(0), side(1)]}
      bestOf={settings.knockoutSetsPerMatch}
      byPoints={settings.scoring === 'points'}
    />
  );
}

/** Sheet of a single group match: grupo/:groupIndex/partido/:matchIndex. */
export function GroupMatchSheetPage() {
  const { view } = useOutletContext<Tournament>();
  const { groupIndex = '0', matchIndex = '0' } = useParams();
  const { settings } = view;
  const group = view.groupStage?.groups[Number(groupIndex)];
  const match = group?.matches.find((candidate) => candidate.index === Number(matchIndex));
  if (!group || !match) return <p className="py-24 text-center">Ese partido no existe.</p>;

  const [first, second] = match.players;
  const pair = `${String(first + 1)}-${String(second + 1)}`;
  const side = (position: number): SheetSide => ({
    player: group.players[position] ?? null,
    from: `${String(position + 1)} del Grupo ${group.name}`,
  });
  return (
    <MatchSheet
      event={`${view.name} · ${view.category}`}
      matchId={`G${group.name} · ${pair}`}
      stage={`Grupo ${group.name} · partido ${pair}`}
      sides={[side(first), side(second)]}
      bestOf={settings.setsPerMatch}
      byPoints={settings.scoring === 'points'}
    />
  );
}
