import { useLayoutEffect, useRef } from 'react';
import { withDefaults } from './classes.ts';

/**
 * The raised tile of a segmented control, sliding smoothly to the option chosen. Goes as
 * the first child of the control (which must be `relative`); the chosen option carries
 * `data-segment-active="true"` and the options are `relative`, so they paint over it. The
 * first placement (and a resize) doesn't slide; under reduced motion it never does. A menu of
 * links can point to its own chosen option with `selector` (':scope > [aria-current="page"]').
 */
export function SegmentedIndicator({
  active,
  className = 'rounded-lg bg-primary-500/25 shadow-[inset_0_1px_0_rgb(255_255_255/0.1),0_1px_2px_rgb(0_0_0/0.35)] ring-1 ring-primary-400/40 ring-inset',
  selector = '[data-segment-active="true"]',
}: {
  /** The option chosen: when it changes, the pill slides to it. */
  active: string | number | boolean;
  /** Its colour (and its corners, round unless given others). */
  className?: string;
  /** How to find the chosen option inside the control. */
  selector?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);

  useLayoutEffect(() => {
    const indicator = ref.current;
    const control = indicator?.parentElement;
    if (!indicator || !control) return;
    const place = (slide: boolean) => {
      const target = control.querySelector<HTMLElement>(selector);
      if (!target) {
        indicator.style.opacity = '0';
        return;
      }
      indicator.style.transitionDuration = slide ? '' : '0ms';
      indicator.style.opacity = '1';
      indicator.style.transform = `translate(${String(target.offsetLeft)}px, ${String(target.offsetTop)}px)`;
      indicator.style.width = `${String(target.offsetWidth)}px`;
      indicator.style.height = `${String(target.offsetHeight)}px`;
    };
    place(placed.current);
    placed.current = true;
    const observer = new ResizeObserver(() => {
      place(false);
    });
    observer.observe(control);
    return () => {
      observer.disconnect();
    };
  }, [active, selector]);

  return (
    <span
      ref={ref}
      aria-hidden="true"
      style={{ opacity: 0 }}
      className={`pointer-events-none absolute top-0 left-0 transition-[transform,width,height] duration-300 ease-(--ease-out-soft) motion-reduce:transition-none ${withDefaults(className, [[/^rounded(-|$)/, 'rounded-full']])}`}
    />
  );
}
