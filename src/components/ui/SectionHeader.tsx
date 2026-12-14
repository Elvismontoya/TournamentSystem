import type { ReactNode } from 'react';

/**
 * A section's title as a poster headline (as on the home page), its text and its actions. The
 * second level of the page's hierarchy (title-section, index.css), under the page's own name.
 */
export function SectionHeader({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h2 className="title-section">{title}</h2>
        {text && <p className="mt-3 text-lead">{text}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
