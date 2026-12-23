import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { publicPath } from '../../api/public.ts';
import { groupsOnly, type CategoryView } from '../../api/types.ts';
import { competitionLabel, sideOf } from './format.ts';
import { PortalTrophy } from './PortalTrophy.tsx';
import { PortalSection } from './PortalParts.tsx';

type Named = { name: string; code: string | null };

/** Who stands on a step: their names (two on a shared 3rd place) and their leagues. */
function StepNames({ names, big = false }: { names: Named[]; big?: boolean }) {
  return (
    <span className="flex flex-col items-center gap-2 px-1 pb-3 text-center">
      {names.map(({ name, code }) => (
        <span key={name} className="flex flex-col items-center">
          <span
            className={`font-display leading-tight font-semibold tracking-[-0.015em] text-balance break-words text-white ${
              big ? 'text-base sm:text-2xl' : 'text-sm sm:text-xl'
            }`}
          >
            {name}
          </span>
          {code && <span className="text-xs text-white/80 sm:text-sm">{code}</span>}
        </span>
      ))}
    </span>
  );
}

/** A step of the podium: who is on it, and the block with its place. */
function Step({
  place,
  names,
  block,
  champion = false,
}: {
  place: number;
  names: Named[];
  /** The block's height and colour. */
  block: string;
  champion?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col items-center justify-end">
      {champion && (
        <span className="relative mb-2 block size-24 sm:size-32">
          <PortalTrophy className="absolute inset-0 size-full" />
        </span>
      )}
      {names.length > 0 && <StepNames names={names} big={champion} />}
      <span
        aria-label={`Puesto ${String(place)}`}
        className={`grid w-full place-items-start justify-center rounded-t-lg pt-2 font-poster text-4xl leading-none text-court-bg sm:pt-3 sm:text-6xl ${block}`}
      >
        {place}
      </span>
    </div>
  );
}

/**
 * The finished tournament's podium: the given competition's 1st, 2nd and 3rd places (the 3rd
 * can be two players), the 3D trophy over the champion, on the blue of the table. Without a
 * final ranking, only its champion. With a way to its bracket (or its final group).
 */
export function HomePodium({ code, competition }: { code: string; competition: CategoryView }) {
  const ranking = competition.ranking ?? [];
  const at = (position: number) =>
    ranking.filter((entry) => entry.position === position).map((entry) => sideOf(entry.player));
  const ranked = at(1);
  const first =
    ranked.length > 0 ? ranked : competition.champion ? [sideOf(competition.champion)] : [];
  const second = at(2);
  const third = at(3);
  const tab = groupsOnly(competition) ? 'grupos' : 'llaves';
  return (
    <PortalSection
      title={`Podio ${competitionLabel(competition)}`}
      action={
        <Link
          to={{
            pathname: `${publicPath(code)}/${tab}`,
            search: `?c=${encodeURIComponent(competition.name)}`,
          }}
          className="inline-flex items-center gap-0.5 text-sm font-semibold text-court-accent hover:underline"
        >
          {tab === 'llaves' ? 'Ver la llave completa' : 'Ver la tabla final'}
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      }
    >
      <div className="overflow-hidden rounded-2xl bg-linear-to-b from-court-blue to-court-deep px-4 pt-6 sm:px-10 sm:pt-8">
        {second.length === 0 && third.length === 0 ? (
          <div className="mx-auto flex max-w-sm flex-col items-center pb-8">
            <span className="relative mb-2 block size-28 sm:size-36">
              <PortalTrophy className="absolute inset-0 size-full" />
            </span>
            <span className="text-sm text-white/80">Campeón</span>
            <StepNames names={first} big />
          </div>
        ) : (
          <div className="mx-auto grid max-w-3xl grid-cols-3 items-end">
            <Step place={2} names={second} block="h-20 bg-court-silver sm:h-28" />
            <Step place={1} names={first} block="h-28 bg-court-ink sm:h-40" champion />
            <Step place={3} names={third} block="h-14 bg-court-bronze sm:h-20" />
          </div>
        )}
      </div>
    </PortalSection>
  );
}
