import { useEffect, useRef } from 'react';

/**
 * A row of chips or tabs that scrolls sideways (on a phone): the chosen one (`[aria-pressed]`
 * or `[aria-selected]` true) is brought to its middle when it changes (e.g. the final, chosen by
 * itself, at the far end of the rounds). Only the row scrolls, never the page.
 */
export function useCenterChosen<T extends HTMLElement>(chosen: unknown) {
  const row = useRef<T>(null);
  useEffect(() => {
    const element = row.current;
    const chip = element?.querySelector<HTMLElement>(
      '[aria-pressed="true"], [aria-selected="true"]',
    );
    if (!element || !chip || element.scrollWidth <= element.clientWidth) return;
    const left = chip.offsetLeft - element.offsetLeft;
    element.scrollLeft = left - (element.clientWidth - chip.offsetWidth) / 2;
  }, [chosen]);
  return row;
}
