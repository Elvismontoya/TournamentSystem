import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type AnimationEvent,
  type CSSProperties,
} from 'react';
import { participantName, type Participant } from '../../api/types.ts';
import { Button } from '../../components/ui/Button.tsx';
import { startGoldSparkles } from './goldSparkles.ts';

// The end of a competition (a category in a division): when its champion is decided while the
// tournament is open (the final's result was just loaded), the 3D trophy jumps onto the screen,
// lands with a squash and bursts into gold sparkles; light rays turn slowly behind it, glints
// flash around it and the champion's name comes in under it. It shows once, over everything (a
// native <dialog>), and closes with "Continuar" (the dialog focuses it on opening) or Esc.
// Under reduced motion: the trophy and the name, still. The keyframes are in index.css
// (.celebration-*).

// three.js is big: the trophy loads apart, only when there is something to celebrate.
const TrophyScene = lazy(() => import('./TrophyScene.tsx'));

/** When the trophy touches down in its jump (see .celebration-jump), in milliseconds. */
const LANDS_AT = 620;

/** Where the glints flash around the trophy: position (% of its box), size and delay. */
const GLINTS: { left: number; top: number; size: number; delay: number }[] = [
  { left: 8, top: 22, size: 34, delay: 700 },
  { left: 86, top: 14, size: 26, delay: 1100 },
  { left: 92, top: 58, size: 38, delay: 1500 },
  { left: 2, top: 66, size: 24, delay: 1900 },
  { left: 60, top: 2, size: 20, delay: 2300 },
  { left: 30, top: 86, size: 22, delay: 2700 },
];

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const delay = (ms: number): CSSProperties => ({ animationDelay: `${String(ms)}ms` });

/** A four-pointed glint. */
function Glint({ left, top, size, delay: wait }: (typeof GLINTS)[number]) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="celebration-glint absolute"
      style={{
        left: `${String(left)}%`,
        top: `${String(top)}%`,
        width: size,
        height: size,
        animationDelay: `${String(wait)}ms`,
      }}
    >
      <path d="M12 0C12.9 8 16 11.1 24 12 16 12.9 12.9 16 12 24 11.1 16 8 12.9 0 12 8 11.1 11.1 8 12 0Z" />
    </svg>
  );
}

/** The trophy jumping in, its glints, and the sparkles over the whole screen. */
function TrophyLanding({ still }: { still: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  // The trophy's place (it doesn't move: its child jumps), where the burst comes from.
  const place = useRef<HTMLDivElement>(null);
  const stopSparkles = useRef<() => void>(() => undefined);
  const timer = useRef(0);

  // The burst waits for the jump to really start (a slow device can start it late), then for
  // the landing.
  const onJumpStart = (event: AnimationEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    timer.current = window.setTimeout(() => {
      const area = canvas.current;
      const box = place.current;
      if (!area || !box) return;
      const frame = area.getBoundingClientRect();
      const landed = box.getBoundingClientRect();
      stopSparkles.current = startGoldSparkles(area, {
        x: (landed.left + landed.width / 2 - frame.left) / frame.width,
        y: (landed.top + landed.height * 0.55 - frame.top) / frame.height,
      });
    }, LANDS_AT);
  };

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      stopSparkles.current();
    },
    [],
  );

  return (
    <>
      {!still && (
        <canvas
          ref={canvas}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 size-full"
        />
      )}
      <div ref={place} className="relative size-[clamp(13rem,38vh,22rem)]">
        <div
          onAnimationStart={still ? undefined : onJumpStart}
          className={`absolute inset-0 ${still ? '' : 'celebration-jump'}`}
        >
          <TrophyScene className="absolute inset-0" />
          {!still &&
            GLINTS.map((glint) => (
              <Glint key={`${String(glint.left)}-${String(glint.top)}`} {...glint} />
            ))}
        </div>
      </div>
    </>
  );
}

export function ChampionCelebration({
  champion,
  competition,
  onClose,
}: {
  champion: Participant;
  /** What was won: "Individual · Sub 19 · Masculino". */
  competition: string;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [still] = useState(prefersReducedMotion);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="celebration-title"
      className="celebration no-print fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden bg-transparent p-0 text-white backdrop:bg-neutral-950/85 backdrop:backdrop-blur-sm"
    >
      <div className="relative isolate flex size-full flex-col items-center justify-center gap-6 px-6 text-center">
        {/* Warm light: a glow behind the trophy and slow rays turning around it. */}
        <div
          aria-hidden="true"
          className={`absolute top-1/2 left-1/2 -z-10 size-[min(140vw,70rem)] -translate-x-1/2 -translate-y-[60%] ${
            still ? '' : 'celebration-rays'
          }`}
        />
        <div
          aria-hidden="true"
          className="absolute top-1/2 left-1/2 -z-10 size-[min(90vw,40rem)] -translate-x-1/2 -translate-y-[62%] rounded-full bg-[radial-gradient(circle,rgb(245_197_66/0.35),rgb(224_165_38/0.12)_45%,transparent_70%)] blur-2xl"
        />

        <TrophyLanding still={still} />

        <div className="relative z-20 flex flex-col items-center gap-3">
          <p
            style={delay(LANDS_AT + 150)}
            className="animate-enter font-display text-xs font-semibold tracking-[0.35em] text-amber-300 uppercase sm:text-sm"
          >
            ¡Campeón!
          </p>
          <h2
            id="celebration-title"
            style={delay(LANDS_AT + 300)}
            className="celebration-name animate-enter font-poster text-[clamp(2.75rem,8vw,6.5rem)] leading-[0.9] tracking-tight uppercase"
          >
            {participantName(champion)}
          </h2>
          <p
            style={delay(LANDS_AT + 450)}
            className="animate-enter text-sm text-neutral-300 sm:text-base"
          >
            {competition}
          </p>
          <Button
            style={delay(LANDS_AT + 800)}
            className="mt-4 animate-enter"
            onClick={() => dialog.current?.close()}
          >
            Continuar
          </Button>
        </div>
      </div>
    </dialog>
  );
}

/**
 * Shows the celebration when the competition on screen gets its champion while the page is
 * open: its champion was none and now there is one (the final was just played). Opening a
 * competition that already has a champion, or switching to one, doesn't celebrate.
 */
export function ChampionCelebrationHost({
  competition,
  label,
  champion,
}: {
  /** The competition on screen (its name: changes when the organizer picks another). */
  competition: string;
  label: string;
  champion: Participant | null;
}) {
  const championId = champion?.id ?? null;
  const [seen, setSeen] = useState({ competition, championId });
  const [celebrating, setCelebrating] = useState<Participant | null>(null);

  // Compared while rendering (React's way to react to a prop change without an effect).
  if (seen.competition !== competition || seen.championId !== championId) {
    setSeen({ competition, championId });
    if (seen.competition === competition && seen.championId === null && champion) {
      setCelebrating(champion);
    }
  }

  if (!celebrating) return null;
  // It opens once the trophy is ready (three.js loads apart), so it all starts together and
  // the screen never darkens with nothing on it.
  return (
    <Suspense fallback={null}>
      <ChampionCelebration
        champion={celebrating}
        competition={label}
        onClose={() => {
          setCelebrating(null);
        }}
      />
    </Suspense>
  );
}
