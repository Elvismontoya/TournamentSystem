import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  text: string;
  children?: ReactNode;
}

export function EmptyState({ icon: Icon, title, text, children }: EmptyStateProps) {
  return (
    <div className="grid place-items-center gap-3 rounded-3xl border border-dashed border-white/15 bg-neutral-950/40 px-6 py-14 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-primary-500/20 text-primary-200 ring-1 ring-primary-400/40">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <p className="mt-1 font-poster text-3xl tracking-tight text-white uppercase">{title}</p>
      <p className="max-w-sm text-sm text-neutral-400">{text}</p>
      {children && <div className="mt-2 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}
