import { createContext, type RefObject } from 'react';

/**
 * The competition picker's band, which stays under the top bar while scrolling, and the room on
 * its right (`slot`): a section's toolbar (PageToolbar) moves its buttons and search there when
 * the page scrolls it up to the band, on the same row as the divisions.
 */
export interface ToolbarDock {
  /** The band (sticky): the toolbar docks once its top reaches the band's bottom. */
  band: RefObject<HTMLElement | null>;
  /** Where the docked buttons go (empty, and hidden, the rest of the time). */
  slot: HTMLElement;
}

/** Null where there is no band (the summary, or outside a tournament). */
export const ToolbarDockContext = createContext<ToolbarDock | null>(null);
