import { Medal } from 'lucide-react';
import { useUrlParam } from '../navigation/useUrlParam.ts';
import type { CategoryView, Division } from '../../api/types.ts';
import { Card } from '../../components/ui/Card.tsx';
import { medalTable, type LeagueMedals } from './medalTable.ts';
import { SegmentedIndicator } from '../../components/ui/SegmentedIndicator.tsx';

// The event's general podium (Resumen, next to the details): the three leagues with most
// medals on small steps, and the whole medal table under them.

/** Each medal's colour: gold, silver, bronze. */
const MEDALS = [
  { key: 'gold', label: 'Oro', dot: 'bg-amber-400' },
  { key: 'silver', label: 'Plata', dot: 'bg-neutral-300' },
  { key: 'bronze', label: 'Bronce', dot: 'bg-orange-600' },
] as const;

/** The step of each place: height and colours (1st the tallest, in the middle). */
const STEPS: Partial<Record<number, { height: string; tone: string }>> = {
  1: { height: 'h-20', tone: 'border-amber-400/50 bg-amber-400/10 text-amber-300' },
  2: { height: 'h-14', tone: 'border-neutral-300/40 bg-neutral-300/10 text-neutral-200' },
  3: { height: 'h-10', tone: 'border-orange-600/50 bg-orange-600/10 text-orange-300' },
};

const total = (league: LeagueMedals) => league.gold + league.silver + league.bronze;

/** The same words ignoring case and accents: «JARDÍN» and «Jardin». */
function sameText(a: string | null, b: string): boolean {
  const plain = (text: string) =>
    text
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
      .trim();
  return a !== null && plain(a) === plain(b);
}

/** One step of the podium: the league's code over its block with its place. */
function Step({ league }: { league: LeagueMedals }) {
  const step = STEPS[league.position] ?? STEPS[3];
  return (
    <li className="flex w-24 flex-col items-center gap-1.5 sm:w-32" title={league.name}>
      {/* leading-tight, not none: `truncate` clips, and the accent of «AMAGÁ» would be cut. */}
      <span className="max-w-full truncate font-poster text-xl leading-tight tracking-tight text-white uppercase">
        {league.code ?? league.name}
      </span>
      <div
        className={`flex w-full items-start justify-center rounded-t-xl border pt-1 font-display text-lg font-bold ${step?.height ?? ''} ${step?.tone ?? ''}`}
      >
        {league.position}.º
      </div>
    </li>
  );
}

/** The branches in the segmented control, in this order (only those played). */
const BRANCHES = ['Femenino', 'Masculino'] as const;

type Branch = 'general' | (typeof BRANCHES)[number];

/** The podium's branch of a competition: mixed (mixed doubles) medals go to Femenino. */
const branchOf = (division: Division): (typeof BRANCHES)[number] =>
  division === 'Masculino' ? 'Masculino' : 'Femenino';

/** Every branch, or one ("General", "Femenino"…) as a segmented control. */
function BranchPicker({
  branches,
  value,
  onChange,
}: {
  branches: (typeof BRANCHES)[number][];
  value: Branch;
  onChange: (branch: Branch) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Rama del podio"
      className="relative flex w-fit max-w-full flex-wrap gap-0.5 rounded-full border border-white/10 bg-neutral-900/60 p-0.5"
    >
      <SegmentedIndicator active={value} />
      {(['general', ...branches] as const).map((branch) => (
        <button
          key={branch}
          type="button"
          role="radio"
          aria-checked={value === branch}
          data-segment-active={value === branch}
          onClick={() => {
            onChange(branch);
          }}
          className={`relative rounded-full px-3 py-1 font-display text-[11px] font-semibold tracking-wide uppercase transition-colors ${
            value === branch ? 'text-white' : 'text-neutral-400 hover:text-white'
          }`}
        >
          {branch === 'general' ? 'General' : branch}
        </button>
      ))}
    </div>
  );
}

/**
 * The general podium of the event: medals by league of the finished categories among
 * `competitions` (those with players), of every branch or of the one chosen.
 */
export function GeneralPodium({ competitions }: { competitions: CategoryView[] }) {
  // The branch shown lives in the URL (?rama=femenino): kept on reload and in a shared link.
  const [branchParam, setBranchParam] = useUrlParam('rama');
  const chosen: Branch =
    BRANCHES.find((option) => option.toLocaleLowerCase('es') === branchParam) ?? 'general';
  const setBranch = (value: Branch) => {
    setBranchParam(value === 'general' ? null : value.toLocaleLowerCase('es'));
  };
  const branches = BRANCHES.filter((option) =>
    competitions.some((competition) => branchOf(competition.division) === option),
  );
  // A branch no longer played (settings changed): back to every branch.
  const branch = chosen === 'general' || branches.includes(chosen) ? chosen : 'general';
  const shown =
    branch === 'general'
      ? competitions
      : competitions.filter((competition) => branchOf(competition.division) === branch);
  const table = medalTable(shown);
  const counted = shown.filter((competition) => competition.finished).length;
  // On the steps: the first three, 2nd – 1st – 3rd as on a real podium.
  const steps = [1, 0, 2].flatMap((index) => table.slice(index, index + 1));

  return (
    <section aria-labelledby="podium-heading" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="podium-heading" className="flex items-center gap-2 text-lg font-semibold">
          <Medal className="size-4 text-amber-400" aria-hidden="true" />
          Podio general
        </h2>
        <p className="text-xs text-neutral-400">
          {counted} de {shown.length} categorías
        </p>
      </div>

      <Card className="flex flex-col gap-4">
        {branches.length > 1 && (
          <div className="flex justify-center">
            <BranchPicker branches={branches} value={branch} onChange={setBranch} />
          </div>
        )}

        {table.length === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-400">
            Aún no termina ninguna categoría de la rama {branch.toLocaleLowerCase('es')}.
          </p>
        ) : (
          <>
            <ol className="flex items-end justify-center gap-3 border-b border-white/10">
              {steps.map((league) => (
                <Step key={league.name} league={league} />
              ))}
            </ol>

            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] tracking-wider text-neutral-500 uppercase">
                  <th scope="col" className="w-8 py-1.5 font-semibold">
                    #
                  </th>
                  <th scope="col" className="py-1.5 font-semibold">
                    Liga
                  </th>
                  {MEDALS.map(({ key, label, dot }) => (
                    <th key={key} scope="col" className="w-16 py-1.5 text-center font-semibold">
                      <span className="inline-flex items-center gap-1">
                        <span className={`size-2 rounded-full ${dot}`} aria-hidden="true" />
                        {label}
                      </span>
                    </th>
                  ))}
                  <th scope="col" className="w-14 py-1.5 text-center font-semibold">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {table.map((league) => (
                  <tr key={league.name} className="text-neutral-200">
                    <td className="py-1.5 text-neutral-500 tabular-nums">{league.position}</td>
                    <td className="max-w-0 truncate py-1.5 pr-2" title={league.name}>
                      {league.code && <b className="mr-1.5 text-white">{league.code}</b>}
                      {/* Once when the code already is the name («AMAGÁ AMAGÁ»). */}
                      {!sameText(league.code, league.name) && (
                        <span className="text-neutral-400">{league.name}</span>
                      )}
                    </td>
                    {MEDALS.map(({ key }) => (
                      <td key={key} className="py-1.5 text-center tabular-nums">
                        {league[key]}
                      </td>
                    ))}
                    <td className="py-1.5 text-center font-semibold text-white tabular-nums">
                      {total(league)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </Card>
    </section>
  );
}
