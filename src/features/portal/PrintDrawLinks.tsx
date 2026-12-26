import { Printer } from 'lucide-react';
import { publicPath } from '../../api/public.ts';
import { SplitButton } from '../../components/ui/SplitButton.tsx';

type Sheet = 'grupos' | 'llaves';

/**
 * Opens the draw to print: the competition's groups or bracket (`competition`), or every
 * competition's (null), only as they were drawn (no results), on a white sheet in a new tab
 * that opens the print dialog by itself (save it as a PDF too). A new tab, not a hidden frame:
 * on a phone a frame would print the page around it.
 */
function openDraw(code: string, sheet: Sheet, competition: string | null): void {
  const search = competition === null ? '' : `?c=${encodeURIComponent(competition)}`;
  window.open(`${publicPath(code)}/imprimir/${sheet}${search}`, '_blank', 'noopener');
}

/**
 * «Imprimir grupos» / «Imprimir llaves» (the organizer's split button): the competition shown;
 * its arrow, when more than one competition has its draw, prints every one's.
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
  // "los grupos", "las llaves".
  const what = sheet === 'grupos' ? 'los grupos' : 'las llaves';
  return (
    <div className="flex justify-end">
      <SplitButton
        icon={Printer}
        label={`Imprimir ${sheet}`}
        title={`Imprimir el sorteo de ${what} de esta categoría (sin resultados)`}
        menuLabel="Más opciones de impresión"
        onClick={() => {
          openDraw(code, sheet, competition);
        }}
        options={
          drawn > 1
            ? [
                {
                  label: 'Todas las categorías',
                  description: `El sorteo de ${what} de cada categoría, una tras otra.`,
                  onSelect: () => {
                    openDraw(code, sheet, null);
                  },
                },
              ]
            : []
        }
      />
    </div>
  );
}
