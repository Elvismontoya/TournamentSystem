import { Printer } from 'lucide-react';
import { Outlet, useParams, useSearchParams } from 'react-router-dom';
import { Loader } from '../../components/ui/Loader.tsx';
import { useAutoPrint } from '../../features/print/useAutoPrint.ts';
import { useTournament } from '../../features/tournament/useTournament.ts';

// Print pages (opened in a new tab): a white sheet with only what goes on paper. The bar
// with the buttons isn't printed. The print dialog opens by itself once the data is in.

export function PrintLayout() {
  const { slug = '' } = useParams();
  const [search] = useSearchParams();
  const state = useTournament(slug, search.get('competencia'));
  useAutoPrint(state.status === 'ready');

  if (state.status === 'loading') {
    return <Loader label="Preparando la planilla…" className="py-24" />;
  }
  if (state.status === 'error') {
    return <p className="py-24 text-center text-red-600">{state.message}</p>;
  }

  return (
    <PrintPage label={`${state.tournament.view.name} · ${state.tournament.view.category}`}>
      <Outlet context={state.tournament} />
    </PrintPage>
  );
}

/**
 * The grey page around the sheets, with a bar on top (what is printed, «Cerrar» and «Imprimir»)
 * that doesn't go on paper. Also the public portal's (its draw).
 */
export function PrintPage({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="print-page min-h-svh bg-neutral-200 pb-10 text-black print:bg-white print:pb-0">
      <div className="no-print sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-neutral-300 bg-white px-6 py-3">
        <p className="min-w-0 truncate text-sm text-neutral-600">{label}</p>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => {
              window.close();
            }}
            className="rounded-lg border border-neutral-300 px-4 py-2 text-sm text-neutral-700 hover:bg-neutral-100"
          >
            Cerrar
          </button>
          <button
            type="button"
            onClick={() => {
              window.print();
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
          >
            <Printer className="size-4" aria-hidden="true" />
            Imprimir
          </button>
        </div>
      </div>
      {children}
    </div>
  );
}

/** A printed sheet: A4 width on screen (with a shadow), the page itself on paper. */
export function Sheet({
  landscape = false,
  children,
}: {
  landscape?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      // On paper the page's own margins (@page) frame it: the sheet takes the printable width
      // (190mm on A4), not the whole page's, or it would be cut on the right.
      className={`sheet mx-auto mt-6 bg-white p-[10mm] font-sans text-[11px] leading-tight text-black shadow-lg print:mt-0 print:w-auto print:p-0 print:shadow-none ${
        landscape ? 'sheet-landscape w-[297mm]' : 'w-[210mm]'
      }`}
    >
      {children}
    </div>
  );
}
