/** Its diameter: `lg` a whole screen loading, `md` inside a page. */
const SIZES = { lg: 'size-11 border-[3px]', md: 'size-8 border-[3px]' } as const;

/**
 * Something loading that has no shape to show yet (the session being checked, a QR being drawn):
 * a small ring in the brand's blue turning quickly (a quick turn makes the wait feel shorter),
 * with what is loading under it. It shows a moment later, so a quick answer never flashes it.
 * Where the page's shape is known, SkeletonArea shows it instead.
 */
export function Loader({
  label,
  size = 'md',
  className = '',
}: {
  /** What is loading, e.g. «Cargando torneos…». */
  label: string;
  size?: keyof typeof SIZES;
  /** Its place, e.g. "py-10". */
  className?: string;
}) {
  return (
    <div role="status" className={`skeleton-area flex flex-col items-center gap-4 ${className}`}>
      <span
        aria-hidden="true"
        className={`${SIZES[size]} animate-[spin_0.8s_linear_infinite] rounded-full border-white/10 border-t-primary-400 motion-reduce:animate-[spin_2.4s_linear_infinite]`}
      />
      <p className="text-sm text-neutral-400">{label}</p>
    </div>
  );
}
