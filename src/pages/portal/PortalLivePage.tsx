import { Radio } from 'lucide-react';
import { LiveTableCard } from '../../features/portal/LiveTableCard.tsx';
import { PortalEmpty, PortalSection } from '../../features/portal/PortalParts.tsx';
import { usePortal } from '../../features/portal/usePortal.ts';

/**
 * En vivo of a tournament's public page: every table with a live scoreboard, the ones playing
 * first, each one following its match point by point, with its video on YouTube when it has one.
 */
export function PortalLivePage() {
  const { boards } = usePortal();
  const playing = (board: (typeof boards)[number]) =>
    board.current !== null && !board.current.state.finished;
  const sorted = boards.toSorted(
    (a, b) => Number(playing(b)) - Number(playing(a)) || a.table - b.table,
  );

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
      <div className="grid gap-4 md:grid-cols-2">
        {sorted.map((board) => (
          <LiveTableCard key={board.table} board={board} />
        ))}
      </div>
    </PortalSection>
  );
}
