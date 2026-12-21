// The broadcast overlay's design (TournamentSystem-backend's src/domain/overlayDesign.ts; keep
// both in sync): where the scoreboard sits on the video, how big, its two colours and what it
// shows. One for the whole tournament, chosen in the broadcast («Diseño del overlay»).
import type { CSSProperties } from 'react';

export type OverlayCorner = 'bottom-left' | 'bottom-right' | 'top-left' | 'top-right';
export type OverlaySize = 'small' | 'medium' | 'large';
export type OverlayShape = 'rounded' | 'square';
export type OverlayFont = 'sans' | 'condensed';
export type OverlayMargin = 'small' | 'medium' | 'large';
export type OverlayBackground = 'solid' | 'translucent';

export interface OverlayDesign {
  corner: OverlayCorner;
  size: OverlaySize;
  /** The rows' colour (#rrggbb). */
  base: string;
  /** The tab's and the points' colour (#rrggbb). */
  accent: string;
  /** The tab on top: set point, match point, final… (else the phase). */
  showMoment: boolean;
  /** Each side's delegation next to its name. */
  showDelegations: boolean;
  /** The cards given (on the rows, and the notice when one is given). */
  showCards: boolean;
  /** Once the match is over, every set's score. */
  showSetScores: boolean;
  /** Rounded corners, or square ones. */
  shape: OverlayShape;
  /** The names' letters: the regular ones, or condensed (the posters'). */
  nameFont: OverlayFont;
  /** The names in capitals. */
  uppercase: boolean;
  /** How far from the video's edges. */
  margin: OverlayMargin;
  /** The rows' background: solid, or letting the video show through a little. */
  background: OverlayBackground;
  /** The ball before the name of who serves. */
  showServe: boolean;
  /** The accent bar on the strip's outer edge. */
  showAccentBar: boolean;
}

export const DEFAULT_OVERLAY: OverlayDesign = {
  corner: 'bottom-left',
  size: 'medium',
  base: '#0b4a4f',
  accent: '#1f8d82',
  showMoment: true,
  showDelegations: true,
  showCards: true,
  showSetScores: true,
  shape: 'rounded',
  nameFont: 'sans',
  uppercase: true,
  margin: 'medium',
  background: 'solid',
  showServe: true,
  showAccentBar: true,
};

/** A design as the server sent it, with what an older server leaves out filled by default. */
export function fullDesign(design: Partial<OverlayDesign> | undefined): OverlayDesign {
  return { ...DEFAULT_OVERLAY, ...design };
}

/** Ready-made colour pairs (rows, accent); any other can be picked by hand. */
export const OVERLAY_THEMES: { name: string; base: string; accent: string }[] = [
  { name: 'Verde azulado', base: '#0b4a4f', accent: '#1f8d82' },
  // The Federación Colombiana de Tenis de Mesa's logo: its blue and its red.
  { name: 'FCTM (azul y rojo)', base: '#14285e', accent: '#d71f2b' },
  { name: 'FCTM (rojo y azul)', base: '#8f1018', accent: '#1f3f99' },
  { name: 'Colombia', base: '#0b2a6b', accent: '#f4c300' },
  { name: 'Azul', base: '#0b2f73', accent: '#1652c4' },
  { name: 'Azul y naranja', base: '#0b2f73', accent: '#f2610c' },
  { name: 'Rojo', base: '#5a1111', accent: '#c62828' },
  { name: 'Verde', base: '#0d3b1e', accent: '#1e8a4a' },
  { name: 'Negro', base: '#14171c', accent: '#3b414b' },
  { name: 'Negro y dorado', base: '#14171c', accent: '#c9a227' },
  { name: 'Blanco', base: '#f4f5f7', accent: '#1652c4' },
];

export const OVERLAY_SCALE: Record<OverlaySize, number> = { small: 0.8, medium: 1, large: 1.25 };

/** The distance to the video's edges (rem of the 120rem-wide video). */
export const OVERLAY_MARGIN: Record<OverlayMargin, string> = {
  small: '1.5rem',
  medium: '3rem',
  large: '5rem',
};

type Rgb = [number, number, number];

function rgbOf(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function hexOf([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`;
}

/** `share` of `first` and the rest of `second`. */
function mix(first: string, second: string, share: number): string {
  const a = rgbOf(first);
  const b = rgbOf(second);
  return hexOf([0, 1, 2].map((i) => a[i] * share + b[i] * (1 - share)) as Rgb);
}

export function luminance(hex: string): number {
  const [r, g, b] = rgbOf(hex).map((part) => {
    const c = part / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const LIGHT_INK = '#ffffff';
const DARK_INK = '#111827';

/** The text colour that reads best on `hex`: white, or near black on a light colour. */
export function inkOn(hex: string): string {
  const background = luminance(hex);
  const onWhite = 1.05 / (background + 0.05);
  const onDark = (background + 0.05) / (luminance(DARK_INK) + 0.05);
  return onWhite >= onDark ? LIGHT_INK : DARK_INK;
}

/**
 * The colours the overlay draws with, as CSS variables (index.css, .ov-*): the rows (base), the
 * tab and the points (accent, a touch toward the base), the sets between both; each with the
 * text colour that reads on it, and the serve dot.
 */
export function overlayStyle(design: OverlayDesign): CSSProperties {
  const sets = mix(design.base, design.accent, 0.65);
  const points = mix(design.accent, design.base, 0.85);
  const rowInk = inkOn(design.base);
  return {
    '--ov-row': design.base,
    '--ov-row-ink': rowInk,
    '--ov-tab': design.accent,
    '--ov-tab-ink': inkOn(design.accent),
    '--ov-sets': sets,
    '--ov-sets-ink': inkOn(sets),
    '--ov-points': points,
    '--ov-points-ink': inkOn(points),
    '--ov-serve': rowInk === LIGHT_INK ? '#f4eeb0' : '#d97706',
    // How much of the rows' colour covers the video under them.
    '--ov-alpha': design.background === 'translucent' ? '78%' : '96%',
  } as CSSProperties;
}
