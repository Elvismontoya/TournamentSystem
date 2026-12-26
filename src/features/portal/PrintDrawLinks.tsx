import { Printer } from 'lucide-react';
import { Link } from 'react-router-dom';
import { publicPath } from '../../api/public.ts';

type Sheet = 'grupos' | 'llaves';

/**
 * A link to print the draw: the competition's groups or bracket (`competition`), or every
 * competition's (null), only as they were drawn (no results), on a white sheet in a new tab
 * that opens the print dialog by itself (save it as a PDF too). A new tab, not a hidden frame:
 * on a phone a frame would print the page around it.
 */
function DrawLink({
  code,
  sheet,
  competition,
  label,
}: {
  code: string;
  sheet: Sheet;
  competition: string | null;
  label: string;
}) {
  const search = competition === null ? '' : `?c=${encodeURIComponent(competition)}`;
  return (
    <Link
      to={`${publicPath(code)}/imprimir/${sheet}${search}`}
      target="_blank"
      rel="noopener"
      className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold text-court-ink ring-1 ring-court-line transition hover:bg-court-blue/15 hover:ring-court-accent/40 active:scale-[0.97]"
    >
      <Printer className="size-4" aria-hidden="true" />
      {label}
    </Link>
  );
}

/**
 * «Imprimir sorteo» (the competition shown) and, when more than one competition has its draw,
 * «Imprimir todas» (every one's, one after the other).
 */
export function PrintDrawLinks({
  code,
  sheet,
  competition,
  drawn,
}: {
  code: string;
  sheet: Sheet;
  /** The competition shown's key ("U15 · Femenino"). */
  competition: string;
  /** How many competitions have their groups (or bracket) drawn. */
  drawn: number;
}) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <DrawLink code={code} sheet={sheet} competition={competition} label="Imprimir sorteo" />
      {drawn > 1 && (
        <DrawLink code={code} sheet={sheet} competition={null} label="Imprimir todas" />
      )}
    </div>
  );
}
