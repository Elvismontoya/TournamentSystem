/**
 * A placeholder block shown while something loads: a neutral-800 shape with a soft shine
 * sweeping across it (`.skeleton` in index.css; all the blocks on screen share one sweep). Give
 * it its size with `className` and its corners with `rounded`. It is decorative: the container
 * of the loading view says what is loading (role="status" and a text for screen readers).
 * Under reduced motion the shine doesn't move.
 */
export function Skeleton({
  className = '',
  rounded = 'rounded-lg',
}: {
  /** Its size and place, e.g. "h-4 w-32". */
  className?: string;
  /** Its corners, e.g. "rounded-full" for a pill. */
  rounded?: string;
}) {
  return <div aria-hidden="true" className={`skeleton ${rounded} ${className}`} />;
}
