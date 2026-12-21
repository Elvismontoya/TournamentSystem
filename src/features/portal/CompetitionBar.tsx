import type { CategoryView, PlayedModality } from '../../api/types.ts';
import { SegmentedIndicator } from '../../components/ui/SegmentedIndicator.tsx';
import { useCenterChosen } from './useCenterChosen.ts';

const MODALITY_ORDER: PlayedModality[] = ['Individual', 'Dobles', 'Dobles mixtos', 'Equipos'];
const MODALITY_LABEL: Record<PlayedModality, string> = {
  Individual: 'Individual',
  Dobles: 'Dobles',
  'Dobles mixtos': 'Mixtos',
  Equipos: 'Equipos',
};

/** A competition's chip, its modality already chosen: "U15 Femenino", "Mayores", "U13". */
const chipLabel = (competition: CategoryView) =>
  competition.division === 'Mixto'
    ? competition.category
    : `${competition.category} ${competition.division}`;

/**
 * The competition shown (Grupos, Llaves): its modality (when the tournament plays more than
 * one) and its category and division, as chips that scroll sideways on a phone. It stays at
 * the top while the page scrolls.
 */
export function CompetitionBar({
  competitions,
  current,
  onChoose,
}: {
  competitions: CategoryView[];
  current: CategoryView;
  onChoose: (name: string) => void;
}) {
  const modalities = MODALITY_ORDER.filter((modality) =>
    competitions.some((competition) => competition.modality === modality),
  );
  const shown = competitions.filter((competition) => competition.modality === current.modality);
  const chips = useCenterChosen<HTMLDivElement>(current.name);
  return (
    <div className="sticky top-0 z-10 -mx-4 md:top-[49px] flex flex-col gap-2.5 edge-fade bg-court-bg/95 [--edge:rgb(6_10_20/0.95)] px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
      {/* The page's own heading, for screen readers: the groups and rounds below are its h3s. */}
      <h2 className="sr-only">
        {current.modality}, {chipLabel(current)}
      </h2>
      {modalities.length > 1 && (
        <div
          role="group"
          aria-label="Modalidad"
          className="relative flex w-fit gap-1 rounded-full bg-court-surface p-1 ring-1 ring-court-line"
        >
          <SegmentedIndicator
            active={current.modality}
            selector=':scope > [aria-pressed="true"]'
            className="rounded-full bg-linear-to-b from-court-blue to-court-deep shadow-[inset_0_1px_0_rgb(255_255_255/0.2),0_1px_2px_rgb(0_0_0/0.35)]"
          />
          {modalities.map((modality) => {
            const chosen = modality === current.modality;
            return (
              <button
                key={modality}
                type="button"
                aria-pressed={chosen}
                onClick={() => {
                  const first = competitions.find((entry) => entry.modality === modality);
                  if (first) onChoose(first.name);
                }}
                className={`relative rounded-full px-3.5 py-1.5 text-sm font-semibold transition active:scale-[0.97] ${
                  chosen ? 'text-white' : 'text-court-muted hover:text-court-ink'
                }`}
              >
                {MODALITY_LABEL[modality]}
              </button>
            );
          })}
        </div>
      )}
      <div
        ref={chips}
        role="group"
        aria-label="Categoría"
        className="-mx-4 flex scroll-px-4 snap-x gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
      >
        {shown.map((competition) => {
          const chosen = competition.name === current.name;
          return (
            <button
              key={competition.name}
              type="button"
              aria-pressed={chosen}
              onClick={() => {
                onChoose(competition.name);
              }}
              className={`shrink-0 snap-start rounded-xl border px-3.5 py-2 text-sm font-semibold transition active:scale-[0.97] ${
                chosen
                  ? 'border-court-ink bg-court-ink text-court-bg'
                  : 'border-court-line bg-court-surface text-court-ink hover:border-court-blue/60'
              }`}
            >
              {chipLabel(competition)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
