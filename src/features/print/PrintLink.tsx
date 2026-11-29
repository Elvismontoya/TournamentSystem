import { Printer } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { printInPage, printUrl } from './printing.ts';

/**
 * Prints a print page (planilla or bracket) of the competition shown, right here: the
 * browser's print dialog opens over the current page, no new tab.
 */
export function PrintLink({
  competition,
  path,
  label,
  compact = false,
}: {
  /** Competition key ("Sub 19 · Femenino"). */
  competition: string;
  /** Page inside /imprimir ("grupo/0", "partido/1/3", "llaves/completa"). */
  path: string;
  label: string;
  /** Icon only (the label goes to screen readers and the tooltip). */
  compact?: boolean;
}) {
  const { slug = '' } = useParams();
  return (
    <button
      type="button"
      title={label}
      onClick={() => {
        printInPage(printUrl(slug, competition, path));
      }}
      className={
        compact
          ? 'grid size-8 place-items-center rounded-full text-neutral-400 transition-colors hover:bg-white/10 hover:text-white'
          : 'inline-flex h-10 items-center gap-2 rounded-full border border-white/15 px-5 font-display text-xs font-semibold tracking-wider text-neutral-100 uppercase transition-colors hover:border-primary-400 hover:bg-primary-500/10'
      }
    >
      <Printer className="size-4" aria-hidden="true" />
      {compact ? <span className="sr-only">{label}</span> : label}
    </button>
  );
}
