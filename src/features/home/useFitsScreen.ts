import { useLayoutEffect, useState, type RefObject } from 'react';

// Whether an element's content fits on the screen under the 4rem header, not counting its own
// vertical padding (a fixed-height frame can eat it). The hero uses it to keep its fixed,
// scroll-linked frame only where the headline and the balls fit; on short phones it falls back
// to its still layout, which grows with the content. It is measured before the first paint and
// again whenever the element or the window changes size (fonts loading, rotating the phone).

/** The header's height: 4rem, as in the sticky `top-16`. */
function headerHeight(): number {
  return parseFloat(getComputedStyle(document.documentElement).fontSize) * 4;
}

export function useFitsScreen(ref: RefObject<HTMLElement | null>): boolean {
  const [fits, setFits] = useState(true);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const check = () => {
      const style = getComputedStyle(element);
      const padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      setFits(element.offsetHeight - padding <= window.innerHeight - headerHeight());
    };
    check();
    const observer = new ResizeObserver(check);
    observer.observe(element);
    window.addEventListener('resize', check);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', check);
    };
  }, [ref]);

  return fits;
}
