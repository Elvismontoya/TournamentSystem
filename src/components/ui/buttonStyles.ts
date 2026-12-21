import { withDefaults } from './classes.ts';

export type ButtonVariant =
  'primary' | 'soft' | 'secondary' | 'outlined' | 'ghost' | 'danger' | 'danger-outlined';

/** The light on a filled button's top edge, and its small drop shadow. */
const RAISED = 'shadow-[inset_0_1px_0_rgb(255_255_255/0.16),0_1px_2px_rgb(0_0_0/0.35)]';

const VARIANTS: Record<ButtonVariant, string> = {
  // The page's main action: the only filled blue, with depth (a gradient, the light on its top
  // edge) and a soft blue halo that grows on hover.
  primary:
    'bg-linear-to-b from-primary-500 to-primary-600 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.22),0_1px_2px_rgb(0_0_0/0.4),0_6px_18px_-6px_rgb(61_79_240/0.6)] hover:from-primary-400 hover:to-primary-500 hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.26),0_1px_2px_rgb(0_0_0/0.4),0_8px_24px_-6px_rgb(61_79_240/0.75)]',
  soft: 'bg-primary-500/[0.12] text-primary-100 ring-1 ring-primary-400/30 ring-inset hover:bg-primary-500/20',
  secondary:
    'bg-white/[0.07] text-neutral-100 ring-1 ring-white/[0.06] ring-inset hover:bg-white/[0.11]',
  outlined:
    'border border-white/[0.12] bg-white/[0.02] text-neutral-100 hover:border-primary-400/60 hover:bg-primary-500/[0.08]',
  ghost: 'text-neutral-300 hover:bg-white/[0.07] hover:text-white',
  // What can't be undone (delete, empty): red, the only red button.
  danger: `bg-red-600 text-white ${RAISED} hover:bg-red-500`,
  // Opens the danger (the confirmation then uses `danger`).
  'danger-outlined': 'border border-red-500/40 text-red-300 hover:bg-red-500/10 hover:text-red-200',
};

/**
 * How every button moves: its colour answers the hover and it presses on click (no lift: in the
 * app they are pressed all day, a calm answer reads better). Under reduced motion they only
 * change colour.
 */
const MOTION =
  'transition-[background-color,border-color,color,transform,box-shadow,--tw-gradient-from,--tw-gradient-to] duration-150 ease-out active:scale-[0.98] motion-reduce:scale-none disabled:active:scale-100';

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
export const toolButtonClass = `inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-white/10 bg-neutral-900 px-3.5 ${LABEL} whitespace-nowrap text-neutral-200 hover:border-primary-400/60 hover:bg-primary-500/[0.08] hover:text-white ${FOCUS} disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-white/10 disabled:hover:bg-neutral-900 ${MOTION}`;

/** A toolbar's main action (Agregar día…): a tool button in the primary blue. */
export const toolPrimaryClass = `inline-flex h-10 shrink-0 items-center gap-2 rounded-xl px-3.5 ${LABEL} whitespace-nowrap ${FOCUS} disabled:cursor-not-allowed disabled:opacity-50 ${MOTION} ${VARIANTS.primary}`;

/**
 * Shared classes so <Button> and <ButtonLink> look identical: 8px corners (as the form fields),
 * sentence-case labels, 40px tall unless given another height or padding.
 */
export function buttonClass(variant: ButtonVariant, extra = ''): string {
  const sized = withDefaults(extra, [
    // At least 40px, growing if a long label wraps.
    [/^(h|min-h|py|p|size)-/, 'min-h-10 py-2'],
    [/^(px|p|size)-/, 'px-4'],
  ]);
  return `inline-flex items-center justify-center gap-2 rounded-xl ${LABEL} ${FOCUS} disabled:cursor-not-allowed disabled:opacity-50 ${MOTION} ${VARIANTS[variant]} ${sized}`;
}
