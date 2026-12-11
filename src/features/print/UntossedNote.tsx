/**
 * Encounters whose sheet can't be printed yet: the toss (which team is ABC, on the left of the
 * sheet) isn't told. It is told in each encounter, in Partidos.
 */
export function UntossedNote({ ids }: { ids: number[] }) {
  const several = ids.length > 1;
  return (
    <p className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
      {several ? 'Los encuentros' : 'El encuentro'} {ids.map((id) => `#${String(id)}`).join(', ')}{' '}
      {several ? 'aún no tienen' : 'aún no tiene'} el sorteo (qué equipo es ABC). Indícalo en{' '}
      {several ? 'cada encuentro' : 'el encuentro'}, en Partidos, antes de imprimir su planilla.
    </p>
  );
}
