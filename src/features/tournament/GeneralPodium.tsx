import { Medal } from 'lucide-react';
import { useUrlParam } from '../navigation/useUrlParam.ts';
import type { CategoryView, Division } from '../../api/types.ts';
import { Card } from '../../components/ui/Card.tsx';
import { DivisionMark } from '../../components/ui/DivisionMark.tsx';
import { medalTable, type LeagueMedals } from './medalTable.ts';
import { SegmentedIndicator } from '../../components/ui/SegmentedIndicator.tsx';
import { PodiumGlow, PodiumStep } from '../knockout/Podium.tsx';

// The event's general podium (Resumen, next to the details): the three leagues with most
// medals on steps like the final ranking's (Clasificación), and the whole medal table under
// them.

/** Each medal's colour: gold, silver, bronze. */
const MEDALS = [
  { key: 'gold', label: 'Oro', dot: 'bg-amber-400' },
  { key: 'silver', label: 'Plata', dot: 'bg-neutral-300' },
  { key: 'bronze', label: 'Bronce', dot: 'bg-orange-600' },
] as const;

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

/** A league's medals under its name on the podium: a dot of each colour and how many. */
function MedalCounts({ league }: { league: LeagueMedals }) {
  return (
    <span className="flex items-center gap-2 tabular-nums">
      {MEDALS.map(({ key, label, dot }) => (
        <span key={key} className="inline-flex items-center gap-1" title={label}>
          <span className={`size-1.5 rounded-full ${dot}`} aria-hidden="true" />
          <span className="sr-only">{label}:</span>
          {league[key]}
        </span>
      ))}
    </span>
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
          className={`relative inline-flex items-center gap-1 rounded-full px-3 py-1 font-display text-[11px] font-semibold tracking-wide uppercase transition-colors ${
            value === branch ? 'text-white' : 'text-neutral-400 hover:text-white'
          }`}
        >
          {branch !== 'general' && <DivisionMark division={branch} className="size-3" />}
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
            <div className="relative isolate overflow-hidden border-b border-white/10">
              <PodiumGlow />
              <ol className="flex items-end justify-center gap-2 sm:gap-3">
                {steps.map((league) => (
                  <PodiumStep
                    key={league.name}
                    position={league.position}
                    name={league.code ?? league.name}
                    title={league.name}
                    // The trophy over the leader only (in the middle), even on a shared 1st.
                    champion={league === table[0]}
                    meta={<MedalCounts league={league} />}
                  />
                ))}
              </ol>
            </div>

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
