import { Radio } from 'lucide-react';
import { LiveTableCard } from '../../features/portal/LiveTableCard.tsx';
import { PortalEmpty, PortalSection } from '../../features/portal/PortalParts.tsx';
import { useFlipList } from '../../features/portal/useFlipList.ts';
import { usePortal } from '../../features/portal/usePortal.ts';

/**
 * En vivo of a tournament's public page: every table with a live scoreboard, the ones playing
 * first, each one following its match point by point, with its video on YouTube when it has one.
 * When a table starts or ends, the cards glide to their new order. One table takes the whole
 * width; more share it (two a row, three on a wide screen).
 */
export function PortalLivePage() {
  const { boards } = usePortal();
  const playing = (board: (typeof boards)[number]) =>
    board.current !== null && !board.current.state.finished;
  const sorted = boards.toSorted(
    (a, b) => Number(playing(b)) - Number(playing(a)) || a.table - b.table,
  );
  const grid = useFlipList<HTMLDivElement>(sorted.map((board) => board.table).join(','));

  if (boards.length === 0) {
    return (
      <PortalEmpty
        icon={Radio}
        title="Todavía no hay mesas en vivo"
        text="Cuando la organización transmita una mesa, aquí verás su marcador punto a punto."
      />
    );
  }
  return (
    <PortalSection title="Mesas">
      <div
        ref={grid}
        className={`relative grid gap-4 ${boards.length > 1 ? 'md:grid-cols-2' : ''} ${
          boards.length > 2 ? '2xl:grid-cols-3' : ''
        }`}
      >
        {sorted.map((board) => (
          <LiveTableCard key={board.table} board={board} />
        ))}
      </div>
    </PortalSection>
  );
}
