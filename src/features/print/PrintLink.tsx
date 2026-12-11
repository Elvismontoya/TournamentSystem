import { ClipboardList, Printer, type LucideIcon } from 'lucide-react';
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
  icon: Icon = Printer,
}: {
  /** Competition key ("Sub 19 · Femenino"). */
  competition: string;
  /** Page inside /imprimir ("grupo/0", "partido/1/3", "llaves/completa"). */
  path: string;
  label: string;
  /** Icon only (the label goes to screen readers and the tooltip). */
  compact?: boolean;
  icon?: LucideIcon;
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
      <Icon className="size-4" aria-hidden="true" />
      {compact ? <span className="sr-only">{label}</span> : label}
    </button>
  );
}

/**
 * Equipos: the two sheets of an encounter, icon only: the «Planilla inscripción equipos»
 * (each captain writes the lineup) and the «Planilla encuentro equipos» (its five matches).
 */
export function EncounterPrintLinks({
  competition,
  path,
  name,
}: {
  competition: string;
  /** The encounter's print page ("grupo/0/partido/2", "partido/1/0"). */
  path: string;
  /** "#12" or "#12 (1-3 del grupo 2)", for the tooltips. */
  name: string;
}) {
  return (
    <>
      <PrintLink
        compact
        icon={ClipboardList}
        competition={competition}
        path={`${path}?planilla=inscripcion`}
        label={`Imprimir planilla de inscripción (alineaciones) del encuentro ${name}`}
      />
      <PrintLink
        compact
        competition={competition}
        path={path}
        label={`Imprimir planilla del encuentro ${name}`}
      />
    </>
  );
}
