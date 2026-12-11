export type ButtonVariant = 'primary' | 'soft' | 'secondary' | 'outlined' | 'ghost';

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-primary-600 text-white shadow-md shadow-primary-600/25 hover:bg-primary-500 hover:shadow-lg hover:shadow-primary-500/30',
  soft: 'bg-primary-500/15 text-primary-100 ring-1 ring-primary-400/40 ring-inset hover:bg-primary-500/25',
  secondary: 'bg-white/10 text-neutral-100 hover:bg-white/15',
  outlined:
    'border border-white/15 bg-neutral-950/30 text-neutral-100 hover:border-primary-400 hover:bg-primary-500/10',
  ghost: 'text-neutral-300 hover:bg-white/10 hover:text-white',
};

/**
 * Shared classes so <Button> and <ButtonLink> look identical: pills with uppercase labels, as on
 * the home page. They step up on hover and press on click; under reduced motion they only change
 * colour.
 */
/**
 * Button (or link) of the section toolbars, with its icon and label: print, edit, redraw…
 * (a title adds the long text or why it's disabled).
 */
export const toolButtonClass =
  'inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-white/15 bg-neutral-950/60 px-4 font-display text-xs font-semibold tracking-wider whitespace-nowrap text-neutral-200 uppercase transition-colors hover:border-primary-400 hover:bg-primary-500/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-white/15 disabled:hover:bg-transparent';

export function buttonClass(variant: ButtonVariant, extra = ''): string {
  return `inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 font-display text-xs font-semibold tracking-wider uppercase transition-[background-color,border-color,color,transform,box-shadow] duration-150 ease-out hover:-translate-y-px active:translate-y-0 active:scale-[0.98] motion-reduce:transform-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 ${VARIANTS[variant]} ${extra}`;
}
