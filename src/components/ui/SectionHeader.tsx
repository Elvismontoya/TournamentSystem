import type { ReactNode } from 'react';

/** A section's title as a poster headline (as on the home page), its text and its actions. */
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
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h2 className="font-poster text-2xl leading-none tracking-tight text-white uppercase sm:text-3xl">
          {title}
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-neutral-400">{text}</p>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
