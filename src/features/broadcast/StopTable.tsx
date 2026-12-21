import { CircleStop } from 'lucide-react';
import { useState } from 'react';
import type { BoardView } from '../../api/broadcast.ts';
import { Button } from '../../components/ui/Button.tsx';
import { Confirm } from './ScoreboardParts.tsx';

/**
 * «Dejar de transmitir»: a table broadcast by mistake (or no longer used) goes back to not
 * broadcast. Its scoreboard goes with its matches and links; what they wrote in the tournament
 * stays. Not while a match with points is being played on it (first it ends or goes off air).
 */
export function StopTable({
  table,
  board,
  onStop,
}: {
  table: number;
  board: BoardView;
  onStop: () => Promise<boolean>;
}) {
  const [asking, setAsking] = useState(false);
  const [stopping, setStopping] = useState(false);
  const state = board.current?.state;
  const inPlay =
    state !== undefined &&
    !state.finished &&
    (state.sets.length > 0 || state.points[0] + state.points[1] > 0);
  const used = board.current !== null || (board.played?.length ?? 0) > 0;

  if (asking && !inPlay) {
    return (
      <Confirm
        text={
          used
            ? `La mesa ${String(table)} deja de transmitirse: se borran su marcador y sus Terminados, y el overlay y el enlace del árbitro dejan de funcionar. Los resultados ya guardados en el torneo se quedan.`
            : `La mesa ${String(table)} deja de transmitirse: el overlay y el enlace del árbitro dejan de funcionar.`
        }
        onCancel={() => {
          setAsking(false);
        }}
      >
        <Button
          variant="danger"
          disabled={stopping}
          onClick={() => {
            setStopping(true);
            void onStop().then((stopped) => {
              setStopping(false);
              if (!stopped) setAsking(false);
            });
          }}
        >
          <CircleStop className="size-4" aria-hidden="true" />
          Dejar de transmitir
        </Button>
      </Confirm>
    );
  }
  return (
    <div className="flex justify-end">
      <Button
        variant="ghost"
        disabled={inPlay}
        title={
          inPlay
            ? 'Hay un partido en juego: termínalo o sácalo del aire primero'
            : `Deja la mesa ${String(table)} sin transmitir`
        }
        onClick={() => {
          setAsking(true);
        }}
        className="text-red-300 hover:text-red-200"
      >
        <CircleStop className="size-4" aria-hidden="true" />
        Dejar de transmitir la mesa {table}
      </Button>
    </div>
  );
}
