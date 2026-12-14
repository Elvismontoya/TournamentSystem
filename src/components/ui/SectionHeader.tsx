import type { ReactNode } from 'react';
import { Dockable } from './Dockable.tsx';

/**
 * A section's title as a poster headline (as on the home page), its text and its actions. The
 * second level of the page's hierarchy (title-section, index.css), under the page's own name.
 */
export function SectionHeader({
  title,
  text,
  dock = false,
  children,
}: {
  title: string;
  text: string;
  /**
   * Its actions move into the competition picker's band while scrolling (Dockable): from sm up,
   * or 'always' (also on a phone).
   */
  dock?: boolean | 'always';
  children?: ReactNode;
}) {
  const actions = 'flex flex-wrap items-center gap-2';
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h2 className="title-section">{title}</h2>
        {text && <p className="mt-3 text-lead">{text}</p>}
      </div>
      {children &&
        (dock ? (
          <Dockable className={actions} onPhone={dock === 'always'}>
            {children}
          </Dockable>
        ) : (
          <div className={actions}>{children}</div>
        ))}
    </div>
  );
}
