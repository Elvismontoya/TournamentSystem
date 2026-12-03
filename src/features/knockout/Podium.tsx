import { lazy, Suspense } from 'react';
import {
  participantBib,
  participantDelegation,
  participantName,
  type RankingEntry,
} from '../../api/types.ts';
import { PlayerBib } from '../groupStage/PlayerBadges.tsx';

// The podium of the final ranking (Clasificación): the 2nd on the left, the champion in the
// middle on the highest step with the 3D trophy over it, and the 3rd (or the two who share
// it) on the right, across the whole width and low, as the full table comes below.

// three.js is big: the trophy loads apart.
const TrophyScene = lazy(() => import('./TrophyScene.tsx'));

const STEPS: Partial<Record<number, { height: string; tone: string; label: string }>> = {
  1: {
    height: 'h-14',
    tone: 'from-tertiary-400/45 to-tertiary-500/10 border-tertiary-400/50 text-tertiary-100',
    label: '1.º',
  },
  2: {
    height: 'h-10',
    tone: 'from-neutral-300/30 to-neutral-400/5 border-neutral-300/40 text-neutral-100',
    label: '2.º',
  },
  3: {
    height: 'h-7',
    tone: 'from-orange-400/35 to-orange-500/5 border-orange-400/40 text-orange-200',
    label: '3.º',
  },
};

function Step({ entry, champion }: { entry: RankingEntry; champion: boolean }) {
  const step = STEPS[entry.position];
  if (!step) return null;
  return (
    <li className="flex w-32 min-w-0 flex-col items-center justify-end sm:w-44">
      {champion && (
        <div className="relative -mb-1 size-14">
          <Suspense fallback={null}>
            <TrophyScene className="absolute inset-0" />
          </Suspense>
        </div>
      )}
      {champion && (
        <p className="font-display text-[10px] font-semibold tracking-[0.25em] text-tertiary-300 uppercase">
          Campeón
        </p>
      )}
      <p
        className={`w-full truncate text-center text-white ${
          champion ? 'font-poster text-xl leading-tight uppercase' : 'text-sm font-semibold'
        }`}
        title={participantName(entry.player)}
      >
        {participantName(entry.player)}
      </p>
      <p className="mb-1.5 flex max-w-full items-center gap-1.5 text-xs text-neutral-400">
        <PlayerBib value={participantBib(entry.player)} />
        <span className="truncate">{participantDelegation(entry.player)}</span>
      </p>
      <div
        className={`grid w-full place-items-center rounded-t-xl border border-b-0 bg-gradient-to-b font-display text-sm font-bold ${step.height} ${step.tone}`}
      >
        {step.label}
      </div>
    </li>
  );
}

export function Podium({ ranking }: { ranking: RankingEntry[] }) {
  const at = (position: number) => ranking.filter((entry) => entry.position === position);
  // 2nd, 1st, 3rd (a shared 3rd place puts both on the right).
  const order = [...at(2), ...at(1).slice(0, 1), ...at(3)];
  if (at(1).length === 0) return null;
  return (
    <section
      aria-label="Podio"
      className="grain relative isolate overflow-hidden rounded-3xl border border-white/10 bg-neutral-900/45 px-4 pt-3"
    >
      {/* A warm glow behind the champion. */}
      <div
        aria-hidden="true"
        className="absolute top-0 left-1/2 -z-10 size-48 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgb(245_158_11/0.22),transparent_70%)] blur-2xl"
      />
      <ol className="flex items-end justify-center gap-2 sm:gap-3">
        {order.map((entry) => (
          <Step key={entry.player.id} entry={entry} champion={entry.position === 1} />
        ))}
      </ol>
    </section>
  );
}
