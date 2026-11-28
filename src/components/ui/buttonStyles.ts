export type ButtonVariant = 'primary' | 'soft' | 'secondary' | 'outlined' | 'ghost';

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-primary-600 text-white shadow-md shadow-primary-600/25 hover:bg-primary-500 hover:shadow-lg hover:shadow-primary-500/30',
  soft: 'bg-primary-500/15 text-primary-100 ring-1 ring-primary-500/40 ring-inset hover:bg-primary-500/25',
  secondary: 'bg-neutral-800 text-neutral-100 hover:bg-neutral-700',
  outlined: 'border border-neutral-700 text-neutral-100 hover:bg-neutral-800',
  ghost: 'text-neutral-300 hover:bg-neutral-800 hover:text-white',
};

/**
 * Shared classes so <Button> and <ButtonLink> look identical. Buttons step up on hover and press
 * on click (the tasteskill hover layer); under reduced motion they only change colour.
 */
export function buttonClass(variant: ButtonVariant, extra = ''): string {
  return `inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 font-display text-sm font-medium transition-[background-color,border-color,color,transform,box-shadow] duration-150 ease-out hover:-translate-y-px active:translate-y-0 active:scale-[0.98] motion-reduce:transform-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 ${VARIANTS[variant]} ${extra}`;
}
