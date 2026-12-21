import type { ReactNode } from 'react';

/**
 * A grey block standing where something is coming (a title, a line, a card), with a soft light
 * passing over it while it loads (still under reduced motion). Its size and shape come from
 * `className` (h-4 w-40, h-36 rounded-none…).
 */
export function Skeleton({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`skeleton block rounded-xl ${className}`} />;
}

/**
 * A page (or a part of it) loading in its own shape: the grey blocks of what is coming, so
 * nothing jumps when it arrives. It shows a moment later (a quick answer never flashes it), and
 * screen readers hear `label`.
 */
export function SkeletonArea({
  label,
  className = '',
  children,
}: {
  /** What is loading, e.g. «Cargando torneos…». */
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="status" className={`skeleton-area ${className}`}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

/** A card loading (the list of tournaments, of broadcasts): `photo` adds the photo on top. */
export function SkeletonCard({ photo = false }: { photo?: boolean }) {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-3xl border border-white/10 bg-neutral-900/45">
      {photo && <Skeleton className="h-36 rounded-none" />}
      <div className="flex flex-1 flex-col gap-3 p-5">
        <Skeleton className="h-7 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="mt-auto h-4 w-2/3" />
      </div>
    </div>
  );
}
