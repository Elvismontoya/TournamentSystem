import { Link } from 'react-router-dom';
import { publicPath } from '../../api/public.ts';
import type { BoardView } from '../../api/broadcast.ts';
import { LiveTableCard } from './LiveTableCard.tsx';
import { PortalSection } from './PortalParts.tsx';
import { useFlipList } from './useFlipList.ts';
import { usePortal } from './usePortal.ts';

/**
 * Inicio, «En las mesas»: the tables playing now, in their own order (by number: a point never
 * moves them). The first one big, on its table; the others compact beside it on a computer (two
 * at its side, the rest in a row under them), one under another on a phone. One table alone
 * isn't drawn wider than 64rem (on its table, the whole width would fill the first screen). A table that starts
 * comes in; the others make room for it, or close the gap of one ending.
 */
export function HomeTables({ boards }: { boards: BoardView[] }) {
  const { code } = usePortal();
  const shown = boards.toSorted((a, b) => a.table - b.table);
  const grid = useFlipList<HTMLDivElement>(shown.map((board) => board.table).join(','));
  const many = shown.length > 1;
  return (
    <PortalSection
      title="En las mesas"
      action={
        <Link
          to={`${publicPath(code)}/en-vivo`}
          className="text-sm font-semibold text-court-accent hover:underline"
        >
          Ver todas las mesas
        </Link>
      }
    >
      <div
        ref={grid}
        className={`relative grid gap-4 ${many ? 'md:grid-cols-2 lg:grid-cols-3' : 'mx-auto w-full max-w-5xl'}`}
      >
        {shown.map((board, index) =>
          index === 0 ? (
            <LiveTableCard
              key={board.table}
              board={board}
              className={many ? `md:col-span-2 ${shown.length > 2 ? 'lg:row-span-2' : ''}` : ''}
            />
          ) : (
            <LiveTableCard key={board.table} board={board} compact className="lg:self-start" />
          ),
        )}
      </div>
    </PortalSection>
  );
}
