import { Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { Eyebrow, LiveDot, MaskLine } from './parts.tsx';
import { revealTiming, useSeen } from './reveal.ts';
import { prefersReducedMotion } from './useScrollProgress.ts';

// The sports, one at a time on a full-width frame that takes turns by itself: every few seconds
// the next sport opens from the centre over the one before (the motion lives in index.css,
// .sport-enter). The bar under the index is the timer: it fills while a sport is shown and,
// when it ends, the next one comes in. It only runs while the section is on screen and the tab
// is visible; the index jumps to a sport and the button pauses it (moving content needs a
// pause). Under reduced motion the sports show as a plain grid of cards, without turns.

export interface Sport {
  name: string;
  detail: string;
  photo: string;
  /** Where the photo is anchored when the frame crops it (CSS object-position); centre if not set. */
  position?: string;
  /** On a wide screen, show the whole photo (centred, over a blurred copy) instead of a crop. */
  whole?: boolean;
  /**
   * The whole photo against the right edge instead of centred: its subject stays clear of the
   * name, written on the left.
   */
  wholeRight?: boolean;
  /** A dark photo, lit up a little so its subject stands out. */
  brighten?: boolean;
  available?: boolean;
}

/** How long each sport stays before the next one comes in. */
const TURN_MS = 2500;

/** Two digits, as in the index ("02"). */
const twoDigits = (value: number) => String(value).padStart(2, '0');

/** Whether the element is (at least half) on screen. */
function useOnScreen(ref: RefObject<HTMLElement | null>, enabled: boolean): boolean {
  const [onScreen, setOnScreen] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || !enabled) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setOnScreen(entry.isIntersecting);
      },
      {
        threshold: 0.5,
      },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [ref, enabled]);
  return onScreen;
}

/** Whether the browser tab is visible. */
function useTabVisible(): boolean {
  const [visible, setVisible] = useState(() => !document.hidden);
  useEffect(() => {
    const update = () => {
      setVisible(!document.hidden);
    };
    document.addEventListener('visibilitychange', update);
    return () => {
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return visible;
}

export function SportsGallery({ sports, photos }: { sports: Sport[]; photos: string }) {
  const [still] = useState(prefersReducedMotion);
  const section = useRef<HTMLElement>(null);
  const onScreen = useOnScreen(section, !still);
  const tabVisible = useTabVisible();
  const [userPaused, setUserPaused] = useState(false);
  // The sport in view, the one it covered (still open below it while the new one opens) and
  // how many turns there have been (0: the first sport shows without opening).
  const [turn, setTurn] = useState({ active: 0, previous: -1, count: 0 });
  // The title rises into place the first time the section comes into view (see reveal.ts).
  const [titleRef, titleSeen] = useSeen(0.3);
  const running = onScreen && tabVisible && !userPaused;

  const show = (index: number) => {
    setTurn((current) =>
      index === current.active
        ? current
        : { active: index, previous: current.active, count: current.count + 1 },
    );
  };
  const next = () => {
    show((turn.active + 1) % sports.length);
  };

  if (still) {
    return (
      <section id="deportes" className="page-container scroll-mt-16 pb-24">
        <Eyebrow>Deportes</Eyebrow>
        <h2 className="mt-3 text-4xl leading-[1.05] font-medium text-white sm:text-5xl">
          Hoy tenis de mesa.
          <br className="hidden sm:block" /> Mañana, tu deporte.
        </h2>
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sports.map((sport) => (
            <li
              key={sport.name}
              className="grain relative isolate flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-3xl border border-white/10 p-6"
            >
              <SportSlide sport={sport} photos={photos} big={false} />
            </li>
          ))}
        </ul>
      </section>
    );
  }

  return (
    <section
      id="deportes"
      ref={section}
      aria-roledescription="carrusel"
      aria-labelledby="deportes-titulo"
      className="relative isolate h-[calc(100svh-4rem)] max-h-[56rem] min-h-[34rem] scroll-mt-16 overflow-hidden"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 bg-linear-to-b from-neutral-950/80 to-transparent pt-10 pb-24">
        <div ref={titleRef} className={`page-container reveal ${titleSeen ? 'seen' : ''}`}>
          <div className="reveal-child" style={revealTiming({ i: 0 })}>
            <Eyebrow>Deportes</Eyebrow>
          </div>
          <h2
            id="deportes-titulo"
            className="mt-3 text-4xl leading-[1.05] font-medium text-white sm:text-5xl"
          >
            <MaskLine step={1}>Hoy tenis de mesa.</MaskLine>
            <MaskLine step={2}>Mañana, tu deporte.</MaskLine>
          </h2>
        </div>
      </div>

      <ul className="absolute inset-0">
        {sports.map((sport, index) => {
          const isActive = index === turn.active;
          const layer = isActive
            ? `z-20 ${turn.count > 0 ? 'sport-enter' : ''}`
            : index === turn.previous
              ? 'z-10'
              : 'invisible';
          return (
            <li
              key={sport.name}
              aria-roledescription="diapositiva"
              aria-label={`${String(index + 1)} de ${String(sports.length)}`}
              aria-hidden={!isActive}
              className={`grain absolute inset-0 isolate flex flex-col justify-end overflow-hidden pb-28 sm:pb-16 ${layer}`}
            >
              <SportSlide sport={sport} photos={photos} big />
            </li>
          );
        })}
      </ul>

      {/* The index, the timer bar and the pause button. */}
      <div className="absolute inset-x-4 bottom-6 z-30 sm:inset-x-auto sm:right-8 sm:bottom-12 sm:w-56">
        <ol className="mb-4 hidden flex-col gap-0.5 text-sm text-on-photo sm:flex">
          {sports.map(({ name }, index) => (
            <li key={name}>
              <button
                type="button"
                onClick={() => {
                  show(index);
                }}
                aria-current={index === turn.active ? 'true' : undefined}
                className={`flex w-full items-center gap-3 rounded-md py-0.5 text-left transition-colors duration-300 hover:text-white ${
                  index === turn.active ? 'font-semibold text-white' : 'text-neutral-400'
                }`}
              >
                <span className="font-mono text-xs font-normal tabular-nums">
                  {twoDigits(index + 1)}
                </span>
                {name}
              </button>
            </li>
          ))}
        </ol>
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs text-neutral-300 tabular-nums sm:hidden">
            {twoDigits(turn.active + 1)} / {twoDigits(sports.length)}
          </span>
          <div className="h-px flex-1 bg-white/15">
            <div
              key={`${String(turn.active)}-${String(turn.count)}`}
              onAnimationEnd={next}
              style={{ '--turn': `${String(TURN_MS)}ms` } as CSSProperties}
              className={`sports-bar h-px origin-left bg-tertiary-500 ${running ? '' : 'paused'}`}
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setUserPaused((paused) => !paused);
            }}
            aria-label={userPaused ? 'Reanudar los deportes' : 'Pausar los deportes'}
            className="grid size-8 place-items-center rounded-full border border-white/20 text-neutral-200 hover:border-white/50 hover:text-white"
          >
            {userPaused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
          </button>
        </div>
      </div>
    </section>
  );
}

/** One sport: its photo, its badge («Disponible» or «Próximamente»), name and detail. */
function SportSlide({ sport, photos, big }: { sport: Sport; photos: string; big: boolean }) {
  const { name, detail, photo, position, whole, wholeRight, brighten, available } = sport;
  const showWhole = big && whole;
  const lit = brighten ? 'brightness-[1.18]' : '';
  return (
    <>
      <img
        src={`${photos}/${photo}`}
        alt=""
        loading="lazy"
        style={{ objectPosition: position }}
        className={`sport-photo absolute inset-0 -z-20 size-full object-cover ${lit} ${
          showWhole ? 'sm:scale-110 sm:blur-2xl sm:brightness-[.4]' : ''
        }`}
      />
      {/* The whole photo, its sides fading into the blurred copy behind it (only its left side
          when it goes against the right edge). */}
      {showWhole && (
        <div
          className={`absolute inset-0 -z-20 hidden sm:flex ${
            wholeRight ? 'justify-end' : 'justify-center'
          }`}
        >
          <img
            src={`${photos}/${photo}`}
            alt=""
            loading="lazy"
            className={`sport-photo h-full w-auto max-w-none ${lit} ${
              wholeRight
                ? '[mask-image:linear-gradient(90deg,transparent,black_15%)]'
                : '[mask-image:linear-gradient(90deg,transparent,black_15%,black_85%,transparent)]'
            }`}
          />
        </div>
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-linear-to-t from-neutral-950 via-neutral-950/30 to-neutral-950/40"
      />
      <div className={`sport-caption ${big ? 'page-container w-full' : ''}`}>
        <span
          className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide uppercase backdrop-blur-md ${
            available
              ? 'bg-secondary-500/20 text-secondary-200'
              : 'bg-neutral-950/60 text-neutral-300'
          }`}
        >
          {available && <LiveDot />}
          {available ? 'Disponible' : 'Próximamente'}
        </span>
        <h3
          className={`mt-6 font-poster leading-[0.95] tracking-tight text-white uppercase text-on-photo ${
            big ? 'text-[clamp(3.5rem,12vw,11rem)]' : 'text-4xl'
          }`}
        >
          {name}
        </h3>
        <p
          className={`mt-3 text-neutral-200 text-on-photo ${big ? 'max-w-md sm:text-lg' : 'text-sm'}`}
        >
          {detail}
        </p>
      </div>
    </>
  );
}
