import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ToolbarDockContext } from '../../layouts/toolbarDock.ts';

/** From sm up: on a phone the buttons scroll away (they would fill the band). */
const WIDE = '(min-width: 40rem)';
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
/**
 * Over the last pixels before the band, the buttons in place fade out with the scroll, down to
 * a floor: still readable if the scroll stops right there.
 */
const FADE = 72;
const FADE_FLOOR = 0.3;
/** How long the copy leaving the band takes to sink out (--animate-dock-out). */
const LEAVE_MS = 220;

/**
 * A section's buttons that move into the competition picker's band (it stays under the top bar)
 * when the page scrolls them up to it, on the right of the divisions, and come back when it
 * scrolls down again. Smooth both ways: in place they fade out with the scroll as they near the
 * band and move once half of them is under it; in the band they rise in (and sink out when
 * they come back). Their place keeps its size meanwhile, so the page doesn't jump. Outside a
 * tournament's sections (no band), simply in place. A submit button must name its form
 * (`form`): in the band it is outside it.
 */
export function Dockable({
  children,
  className = '',
  onPhone = false,
}: {
  children: ReactNode;
  /** The layout of the buttons, the same in place and in the band. */
  className?: string;
  /** Also on a phone: few buttons that must stay at hand (Configuración's «Guardar»). */
  onPhone?: boolean;
}) {
  const dock = useContext(ToolbarDockContext);
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const [docked, setDocked] = useState(false);
  // Just back in place: the band's copy sinks out meanwhile.
  const [leaving, setLeaving] = useState(false);
  // Its size before docking: kept while the buttons are in the band.
  const [size, setSize] = useState({ width: 0, height: 0 });
  // The last state set from the scroll (read only there, not while rendering).
  const dockedNow = useRef(false);

  useEffect(() => {
    if (!element || !dock) return;
    const wide = window.matchMedia(WIDE);
    const reduced = window.matchMedia(REDUCED_MOTION);
    let frame = 0;
    const check = () => {
      frame = 0;
      const bandBottom = dock.band.current?.getBoundingClientRect().bottom ?? 0;
      const box = element.getBoundingClientRect();
      // How far its middle is from the band: below 0, half of it is under the band.
      const distance = box.top + box.height / 2 - bandBottom;
      const can = onPhone || wide.matches;
      const next = can && distance < 0;
      if (!next) {
        const near = Math.min(1, Math.max(0, distance / FADE));
        if (can) {
          element.style.setProperty('opacity', String(FADE_FLOOR + (1 - FADE_FLOOR) * near));
        } else {
          element.style.removeProperty('opacity');
        }
        setSize((last) =>
          last.width === box.width && last.height === box.height
            ? last
            : { width: box.width, height: box.height },
        );
      }
      if (next !== dockedNow.current) {
        dockedNow.current = next;
        setDocked(next);
        setLeaving(!next && !reduced.matches);
      }
    };
    const schedule = () => {
      if (frame === 0) frame = requestAnimationFrame(check);
    };
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      element.style.removeProperty('opacity');
    };
  }, [element, dock, onPhone]);

  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => {
      setLeaving(false);
    }, LEAVE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [leaving]);

  const inBand = docked && dock !== null;
  return (
    <>
      {/* In the band: left empty, its size kept. Back from the band: the buttons rise in, as
          they did there. */}
      <div
        ref={setElement}
        // The fade follows the scroll, eased a little (smooth even on a jumpy wheel).
        className={`${className} transition-opacity duration-200 ease-out motion-reduce:transition-none ${leaving ? 'animate-dock-in' : ''}`}
        style={inBand ? { minWidth: size.width, minHeight: size.height } : undefined}
      >
        {!inBand && children}
      </div>
      {/* While sinking out it is only a picture: the real buttons are back in place. */}
      {dock &&
        (inBand || leaving) &&
        createPortal(
          <div
            inert={!inBand}
            className={`${className} ${inBand ? 'animate-dock-in' : 'animate-dock-out'}`}
          >
            {children}
          </div>,
          dock.slot,
        )}
    </>
  );
}
