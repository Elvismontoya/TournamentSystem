import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  text: string;
  children?: ReactNode;
}

/**
 * Nothing here yet, and what to do about it. Its title is a step below the section's
 * (title-sub), so the section's header above it still leads.
 */
export function EmptyState({ icon: Icon, title, text, children }: EmptyStateProps) {
  return (
    <div className="grid place-items-center gap-3 rounded-3xl border border-dashed border-white/15 bg-neutral-950/40 px-6 py-16 text-center sm:py-20">
      <span className="grid size-14 place-items-center rounded-full bg-primary-500/20 text-primary-200 ring-1 ring-primary-400/40">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <p className="mt-2 title-sub">{title}</p>
      <p className="max-w-md text-sm leading-relaxed text-neutral-300">{text}</p>
      {children && <div className="mt-3 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}
