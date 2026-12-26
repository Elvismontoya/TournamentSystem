import { useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import type { PublicTournament } from '../../api/public.ts';
import type { CategoryView } from '../../api/types.ts';
import { competitionLabel } from '../../features/portal/format.ts';
import { usePortalData } from '../../features/portal/usePortal.ts';
import { useAutoPrint } from '../../features/print/useAutoPrint.ts';
import { BracketSheets } from '../print/BracketHalfPage.tsx';
import { GroupsDrawSheet } from '../print/AllGroupsSheetPage.tsx';
import { PrintPage, Sheet } from '../print/PrintLayout.tsx';

// The draw of a public tournament, to print or save as a PDF (opened in a new tab from Grupos
// or Llaves): the organizer's sheets with only how it was drawn, no results, schedules or
// champion. «grupos»: each group's players in the order of the draw; «llaves»: the bracket's
// first round (and who goes on by a bye). `?c=` is the competition (without it, all of them).

const SHEETS = { grupos: 'los grupos', llaves: 'las llaves' } as const;
type SheetName = keyof typeof SHEETS;

const isSheet = (value: string): value is SheetName => value in SHEETS;

/** "Sorteo de las llaves U15 Femenino · Abierto": the tab's title, the PDF's name. */
function titleOf(sheet: SheetName, competition: CategoryView | null, name: string): string {
  const what = competition ? `${SHEETS[sheet]} ${competitionLabel(competition)}` : SHEETS[sheet];
  return `Sorteo de ${what} · ${name}`;
}

/** The drawn brackets (the competition's, or every one's), only as they were drawn. */
function BracketDraw({
  data,
  competition,
}: {
  data: PublicTournament;
  competition: CategoryView | null;
}) {
  const drawn = (competition ? [competition] : data.categories).flatMap((entry) =>
    entry.knockout ? [{ entry, knockout: entry.knockout }] : [],
  );
  if (drawn.length === 0) {
    return (
      <Sheet>
        <h1 className="text-center text-[22px] leading-none font-bold uppercase">{data.name}</h1>
        <p className="mt-6 text-center text-[12px]">Todavía no hay llaves sorteadas.</p>
      </Sheet>
    );
  }
  return drawn.map(({ entry, knockout }) => (
    <BracketSheets
      key={entry.name}
      view={{ name: data.name, category: entry.name }}
      knockout={knockout}
      drawOnly
    />
  ));
}

export function PortalPrintPage() {
  const { code = '', sheet = '' } = useParams();
  const [params] = useSearchParams();
  const state = usePortalData(code);
  const known = isSheet(sheet);
  useAutoPrint(state.status === 'ready' && known);

  const data = state.status === 'ready' ? state.portal.data : null;
  const only = params.get('c');
  const competition = data?.categories.find((entry) => entry.name === only) ?? null;
  const title = data && isSheet(sheet) ? titleOf(sheet, competition, data.name) : null;
  useEffect(() => {
    if (title) document.title = title;
  }, [title]);

  if (state.status === 'loading') {
    return <p className="py-24 text-center text-neutral-600">Preparando el sorteo…</p>;
  }
  if (state.status !== 'ready') {
    return <p className="py-24 text-center text-red-600">{state.message}</p>;
  }
  if (!data || !title) {
    return <p className="py-24 text-center text-neutral-600">Esta hoja no existe.</p>;
  }
  return (
    <PrintPage label={title}>
      {sheet === 'grupos' ? (
        <GroupsDrawSheet data={data} only={competition ? competition.name : null} />
      ) : (
        <BracketDraw data={data} competition={competition} />
      )}
    </PrintPage>
  );
}
