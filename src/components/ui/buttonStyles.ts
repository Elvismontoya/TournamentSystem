import { withDefaults } from './classes.ts';

export type ButtonVariant =
  'primary' | 'soft' | 'secondary' | 'outlined' | 'ghost' | 'danger' | 'danger-outlined';

const VARIANTS: Record<ButtonVariant, string> = {
  // No streak of light here (`shine`): the app's buttons are pressed all day; the home page
  // keeps it on its own few.
  primary:
    'bg-primary-600 text-white shadow-md shadow-primary-600/25 hover:bg-primary-500 hover:shadow-lg hover:shadow-primary-500/30',
  soft: 'bg-primary-500/15 text-primary-100 ring-1 ring-primary-400/40 ring-inset hover:bg-primary-500/25',
  secondary: 'bg-white/10 text-neutral-100 hover:bg-white/15',
  outlined:
    'border border-white/15 bg-neutral-950/30 text-neutral-100 hover:border-primary-400 hover:bg-primary-500/10',
  ghost: 'text-neutral-300 hover:bg-white/10 hover:text-white',
  // What can't be undone (delete, empty): red, the only red button.
  danger:
    'bg-red-600 text-white shadow-md shadow-red-600/25 hover:bg-red-500 hover:shadow-lg hover:shadow-red-500/30',
  // Opens the danger (the confirmation then uses `danger`).
  'danger-outlined': 'border border-red-500/40 text-red-300 hover:bg-red-500/10 hover:text-red-200',
};

/**
 * How every button moves: it steps up on hover and presses on click (its icons stay still: in
 * the app they are pressed all day, so the home page alone moves them, `icon-motion`). Under
 * reduced motion they only change colour.
 */
const MOTION =
  'transition-[background-color,border-color,color,transform,box-shadow] duration-150 ease-out hover:-translate-y-px active:translate-y-0 active:scale-[0.98] motion-reduce:translate-none motion-reduce:scale-none disabled:hover:translate-y-0 disabled:active:scale-100';

/**
 * The label's type, the same on every button: display letters in sentence case («Agregar
 * participante»), which read faster than small capitals.
 */
const LABEL = 'font-display text-sm font-semibold';

const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400';

/**
 * Button (or link) of the section toolbars, with its icon and label: print, edit, redraw…
 * (a title adds the long text or why it's disabled). As tall as every other button (h-10).
 */
export const toolButtonClass = `inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-white/15 bg-neutral-950/60 px-4 ${LABEL} whitespace-nowrap text-neutral-200 hover:border-primary-400 hover:bg-primary-500/10 hover:text-white ${FOCUS} disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-white/15 disabled:hover:bg-transparent ${MOTION}`;

/** A toolbar's main action (Agregar día…): a tool button in the primary blue. */
export const toolPrimaryClass = `inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 ${LABEL} whitespace-nowrap ${FOCUS} disabled:cursor-not-allowed disabled:opacity-50 ${MOTION} ${VARIANTS.primary}`;

/**
 * Shared classes so <Button> and <ButtonLink> look identical: pills with sentence-case labels, as on
 * the home page, 40px tall (as the form fields) unless given another height or padding.
 */
export function buttonClass(variant: ButtonVariant, extra = ''): string {
  const sized = withDefaults(extra, [
    // At least 40px, growing if a long label wraps.
    [/^(h|min-h|py|p|size)-/, 'min-h-10 py-2'],
    [/^(px|p|size)-/, 'px-5'],
  ]);
  return `inline-flex items-center justify-center gap-2 rounded-full ${LABEL} ${FOCUS} disabled:cursor-not-allowed disabled:opacity-50 ${MOTION} ${VARIANTS[variant]} ${sized}`;
}
