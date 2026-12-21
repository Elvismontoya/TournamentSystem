export function LiveBadge({ label = 'En vivo' }: { label?: string }) {
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-lg bg-secondary-500/10 px-2 text-xs font-medium text-secondary-300 ring-1 ring-secondary-400/30 ring-inset">
      <span className="relative flex size-1.5">
        <span className="absolute inline-flex size-full rounded-full bg-secondary-400 opacity-75 motion-safe:animate-ping" />
        <span className="relative inline-flex size-1.5 rounded-full bg-secondary-400" />
      </span>
      {label}
    </span>
  );
}
