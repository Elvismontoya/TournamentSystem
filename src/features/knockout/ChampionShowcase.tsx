import { lazy, Suspense, type ReactNode } from 'react';
import {
  participantBib,
  participantDelegation,
  participantName,
  type Participant,
  type RankingEntry,
} from '../../api/types.ts';
import { PlayerBib } from '../groupStage/PlayerBadges.tsx';

// The champion's moment: the 3D trophy turning next to the winner's name as a poster headline,
// and the rest of the podium once the ranking is closed. Shown in Resumen, Llaves and
// Clasificación.

// three.js is big: the trophy loads apart, only where there is a champion.
const TrophyScene = lazy(() => import('./TrophyScene.tsx'));

/** "2.º", "3.º" (shared third places show the same). */
const PODIUM_LABEL: Partial<Record<number, string>> = { 2: '2.º', 3: '3.º' };

export function ChampionShowcase({
  champion,
  ranking,
  note,
  compact = false,
  children,
}: {
  champion: Participant;
  /** A low strip, only as wide as it needs (Llaves: the bracket comes first). */
  compact?: boolean;
  /** Final ranking, once closed: its 2nd and 3rd(s) are the podium. */
  ranking?: RankingEntry[] | null;
  /** A line under the name (e.g. what is still missing to close the ranking). */
  note?: string;
  /** Actions under the podium (e.g. a link to the full ranking). */
  children?: ReactNode;
}) {
  const podium = (ranking ?? []).filter((entry) => entry.position === 2 || entry.position === 3);

  const podiumList = podium.length > 0 && (
    <ul className="flex flex-wrap gap-2">
      {podium.map((entry) => (
        <li
          key={entry.player.id}
          className="flex items-center gap-2 rounded-full border border-white/10 bg-neutral-950/50 py-0.5 pr-3 pl-0.5 text-xs backdrop-blur-md"
        >
          <span
            className={`grid size-6 place-items-center rounded-full font-display text-[11px] font-bold ${
              entry.position === 2
                ? 'bg-neutral-300/20 text-neutral-100'
                : 'bg-orange-500/20 text-orange-300'
            }`}
          >
            {PODIUM_LABEL[entry.position]}
          </span>
          <span className="font-medium text-white">{participantName(entry.player)}</span>
        </li>
      ))}
    </ul>
  );

  if (compact) {
    return (
      <section
        aria-label="Campeón"
        className="relative isolate flex w-fit max-w-full flex-wrap items-center gap-x-4 gap-y-2 overflow-hidden rounded-2xl border border-tertiary-500/30 bg-neutral-900/45 py-1.5 pr-4 pl-1"
      >
        <div className="relative size-14 shrink-0">
          <Suspense fallback={null}>
            <TrophyScene className="absolute inset-0" />
          </Suspense>
        </div>
        <div className="min-w-0">
          <p className="font-display text-[10px] font-semibold tracking-[0.25em] text-tertiary-300 uppercase">
            Campeón
          </p>
          <p className="flex items-center gap-2">
            <span className="truncate font-poster text-lg leading-tight tracking-tight text-white uppercase">
              {participantName(champion)}
            </span>
            <PlayerBib value={participantBib(champion)} />
            <span className="truncate text-xs text-neutral-400">
              {participantDelegation(champion)}
            </span>
          </p>
          {note && <p className="text-xs text-tertiary-200">{note}</p>}
        </div>
        {podiumList}
        {children}
      </section>
    );
  }

  return (
    <section
      aria-label="Campeón"
      className="grain relative isolate grid overflow-hidden rounded-3xl border border-tertiary-500/30 bg-neutral-900/45 grid-cols-[6.5rem_1fr] sm:grid-cols-[8.5rem_1fr]"
    >
      {/* A warm glow behind the trophy. */}
      <div
        aria-hidden="true"
        className="absolute -top-8 -left-8 -z-10 size-40 rounded-full bg-[radial-gradient(circle,rgb(245_158_11/0.28),rgb(31_45_230/0.12)_55%,transparent_72%)] blur-2xl"
      />
      <div className="relative min-h-32 sm:min-h-36">
        <Suspense fallback={null}>
          <TrophyScene className="absolute inset-0" />
        </Suspense>
      </div>

      <div className="flex min-w-0 flex-col justify-center gap-2.5 py-4 pr-5 sm:pr-6">
        <div>
          <p className="font-display text-[11px] font-semibold tracking-[0.25em] text-tertiary-300 uppercase">
            Campeón
          </p>
          <h3 className="mt-1 font-poster text-[clamp(1.5rem,2.5vw,2rem)] leading-[0.95] tracking-tight text-white uppercase">
            {participantName(champion)}
          </h3>
          <p className="mt-1.5 flex items-center gap-2 text-sm text-neutral-300">
            <PlayerBib value={participantBib(champion)} />
            {participantDelegation(champion)}
          </p>
          {note && <p className="mt-1.5 text-sm text-tertiary-200">{note}</p>}
        </div>

        {podiumList}
        {children && <div className="flex flex-wrap gap-3">{children}</div>}
      </div>
    </section>
  );
}
