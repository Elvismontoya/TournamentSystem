import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Layers,
  ListOrdered,
  Network,
  QrCode,
  Repeat,
  Share2,
  Shuffle,
  Smartphone,
  Trophy,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { LiveBadge } from '../components/LiveBadge.tsx';
import { Card } from '../components/ui/Card.tsx';
import { Eyebrow, LiveDot, MaskLine } from '../features/home/parts.tsx';
import { revealTiming, useSeen } from '../features/home/reveal.ts';
import { SportsGallery, type Sport } from '../features/home/SportsGallery.tsx';
import { useFitsScreen } from '../features/home/useFitsScreen.ts';
import { useScrollProgress } from '../features/home/useScrollProgress.ts';
import type { AppLayoutContext } from '../layouts/AppLayout.tsx';
import { LegalLinks } from '../layouts/SiteFooter.tsx';

// Landing page: dark and photographic, with big poster headlines, pill buttons and one block
// per screen (hero on a full-bleed photo, product next to a photo, a drag-to-compare of two
// sports, the sports, a full-bleed stadium, the steps, the formats, the FAQ and a closing
// call). The platform is for any sport; today only table tennis is available. All content is
// fixed marketing text. Photos: Unsplash (free license), credited in the footer.

const PHOTOS = '/images/home';

// The hero's 3D balls: three.js is big, so it loads apart and the page doesn't wait for it.
const BallsScene = lazy(() => import('../features/home/BallsScene.tsx'));

// For now only table tennis (individual) is available; the other sports say «Próximamente».
const SPORTS: Sport[] = [
  {
    name: 'Tenis de mesa',
    detail: 'Individual · grupos y llaves, al mejor de 3, 5 o 7 sets',
    photo: 'tenis-de-mesa-raquetas.jpg',
    available: true,
    whole: true,
  },
  {
    name: 'Tenis de campo',
    detail: 'Sets con tie-break, al mejor de 3 o 5',
    photo: 'tenis-de-campo-arcilla.jpg',
    whole: true,
  },
  // Where to anchor each crop on a phone: the boot on the ball, and the ball and rim. The
  // basketball photo, dark and with its ball low on the left, goes against the right edge on
  // a wide screen (clear of the name) and a little brighter.
  {
    name: 'Fútbol',
    detail: 'Empates y tabla 3 / 1 / 0',
    photo: 'futbol-balon.jpg',
    position: '50% 30%',
    whole: true,
  },
  {
    name: 'Baloncesto',
    detail: 'Puntos por cuarto y prórroga',
    photo: 'baloncesto-aro.jpg',
    position: '28% 50%',
    whole: true,
    wholeRight: true,
    brighten: true,
  },
  {
    name: 'Voleibol',
    detail: 'Sets con puntuación 3/0 y 2/1',
    photo: 'voleibol-saque.jpg',
    whole: true,
  },
];

const FEATURES: { title: string; text: string; icon: LucideIcon }[] = [
  {
    title: 'Sorteo con cabezas de serie',
    text: 'Reparte a los participantes en grupos según su ranking para que los mejores no se crucen antes de tiempo.',
    icon: Shuffle,
  },
  {
    title: 'Llaves que avanzan solas',
    text: 'Carga el resultado y el ganador pasa a la ronda siguiente, con byes automáticos, hasta el campeón.',
    icon: Trophy,
  },
  {
    title: 'Resultados desde el celular',
    text: 'Set por set (11-8, 9-11…). Tablas, desempates y llaves se actualizan solos.',
    icon: Zap,
  },
  {
    title: 'Comparte con un link',
    text: 'Cada torneo tiene su página pública con enlace y código QR para la sede. Nadie necesita cuenta.',
    icon: Share2,
  },
];

const STEPS = [
  {
    title: 'Crea el torneo',
    text: 'Elige deporte, formato y fechas. Por ejemplo: tenis de mesa individual, al mejor de 5 sets.',
  },
  {
    title: 'Inscribe y sortea',
    text: 'Añade a los jugadores o importa la planilla, y sortea los grupos con cabezas de serie.',
  },
  {
    title: 'Juega y comparte',
    text: 'Carga los resultados, imprime las planillas y comparte el link para seguir el torneo en vivo.',
  },
];

const FORMATS: { name: string; text: string; icon: LucideIcon; soon?: boolean }[] = [
  {
    name: 'Grupos + eliminación',
    text: 'Fase de grupos y los mejores pasan al cuadro principal, como en un open de tenis de mesa.',
    icon: ListOrdered,
  },
  {
    name: 'Eliminación directa',
    text: 'Cuadro de 16, 32 o 64 con pases directos (byes) automáticos.',
    icon: Network,
  },
  {
    name: 'Todos contra todos',
    text: 'Liga donde cada participante enfrenta a todos los demás.',
    icon: Repeat,
  },
  {
    name: 'Doble eliminación y suizo',
    text: 'Formatos avanzados para torneos competitivos.',
    icon: Layers,
    soon: true,
  },
];

// Answers describe what the platform does today: table tennis, individual category.
const FAQS = [
  {
    q: '¿Qué deportes puedo organizar?',
    a: 'Por ahora, tenis de mesa. Fútbol, baloncesto, voleibol y otros deportes llegarán más adelante, cada uno con su propia forma de puntuar.',
  },
  {
    q: '¿Qué categorías puedo crear?',
    a: 'Por ahora, torneos individuales (un jugador contra otro), por categorías de edad y por rama: masculino, femenino o mixto. Dobles y equipos llegarán más adelante.',
  },
  {
    q: '¿Cómo se arman los grupos?',
    a: 'Los mejores del ranking encabezan un grupo cada uno y el resto se reparte en serpiente por ranking (ida y vuelta), separando a los jugadores de la misma delegación siempre que se pueda. Los grupos son de 3 a 6 jugadores.',
  },
  {
    q: '¿Cómo se calculan las tablas?',
    a: 'Por defecto, 2 puntos por victoria, 1 por derrota y 0 si no se presenta (W.O.); se puede cambiar en la configuración. Si hay empate, cuentan solo los partidos entre los empatados: primero los puntos, luego el cociente de sets y luego el de puntos. Si siguen empatados, se sortea.',
  },
  {
    q: '¿Cómo funcionan las llaves?',
    a: 'Pasan el 1.º y el 2.º de cada grupo. Los primeros son cabezas de serie y cada 2.º va a la mitad contraria de su 1.º, así que solo podrían volver a cruzarse en la final. El ganador de cada partido avanza solo y puedes elegir si se juega el partido por el 3.er puesto.',
  },
  {
    q: '¿Los partidos son al mejor de cuántos sets?',
    a: 'Tú lo eliges: al mejor de 1, 3, 5, 7 o 9 sets, por separado para los grupos y para las llaves. Los sets son a 11 puntos con 2 de diferencia.',
  },
];

/** Who took each photo (Unsplash), for the footer's credits. */
const PHOTO_CREDITS = [
  'Ivan Cortez',
  'Hongjin Wang',
  'Inkiipow',
  'August Phlieger',
  'Marko Brečić',
  'Tom Briskey',
  'Happysurd Photography',
  'Eduard Delputte',
  'Daniel van den Berg',
];

const GROUP = [
  { player: 'Carlos Silva', won: 3, sets: '9-2', pts: 6, dot: 'bg-primary-400' },
  { player: 'Marcos Ruiz', won: 2, sets: '7-4', pts: 5, dot: 'bg-secondary-500' },
  { player: 'Andrés Peña', won: 1, sets: '4-7', pts: 4, dot: 'bg-tertiary-500' },
  { player: 'Diego Rojas', won: 0, sets: '1-9', pts: 3, dot: 'bg-neutral-400' },
];

/** The first three games of the live match (Carlos Silva 2-1); the 4th is played live. */
const LIVE_GAMES = [
  ['11', '8'],
  ['9', '11'],
  ['11', '6'],
];

/** Who wins each point of the 4th game (A: Carlos Silva, B: Marcos Ruiz): 11-9 for A. */
const POINTS = 'ABAABABBAABABABAABBA';
const POINT_MS = 320;
/** Time the result stays before the game is played again. */
const HOLD_MS = 1800;

/** True when the visitor asked for less motion. */
function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * The live game of the preview: point after point to 11-9, the result held a moment, and again.
 * With reduced motion it stays on the result.
 */
function useLiveGame(): { a: number; b: number; over: boolean } {
  const [still] = useState(prefersReducedMotion);
  const [played, setPlayed] = useState(() => (still ? POINTS.length : 6));
  useEffect(() => {
    if (still) return;
    const over = played >= POINTS.length;
    const timer = setTimeout(
      () => {
        setPlayed(over ? 0 : played + 1);
      },
      over ? HOLD_MS : POINT_MS,
    );
    return () => {
      clearTimeout(timer);
    };
  }, [still, played]);
  const scored = POINTS.slice(0, played);
  // Plain ASCII letters: counting them by removing the other one is safe.
  const a = scored.replaceAll('B', '').length;
  return { a, b: scored.length - a, over: played >= POINTS.length };
}

/** Delay of an entrance animation (staggered, once). */
const delay = (ms: number): CSSProperties => ({ animationDelay: `${String(ms)}ms` });

/**
 * A block that comes into place the first time it comes into view (see features/home/reveal.ts):
 * it rises (`rise`), comes from the left (`left`), straightens up from tilted back (`tilt`),
 * opens from the middle (`open`) or stays still while its pieces move (`static`).
 */
function Reveal({
  children,
  className = '',
  after = 0,
  as: Tag = 'div',
  variant = 'rise',
  shown,
}: {
  children: ReactNode;
  className?: string;
  /** Delay (ms) after coming into view, to stagger blocks side by side. */
  after?: number;
  /** "li" inside a list. */
  as?: 'div' | 'li';
  variant?: 'rise' | 'left' | 'tilt' | 'open' | 'static';
  /** When it comes in, if the section decides it (instead of the block's own view). */
  shown?: boolean;
}) {
  const [ref, seen] = useSeen();
  return (
    <Tag
      ref={shown === undefined ? ref : undefined}
      style={revealTiming({ after })}
      className={`reveal reveal-${variant} ${(shown ?? seen) ? 'seen' : ''} ${className}`}
    >
      {children}
    </Tag>
  );
}

/** Slow at both ends (0..1 → 0..1). */
const smooth = (value: number) => value * value * (3 - 2 * value);

/** The comparator's demo once in view: the divider goes left, right and back to the middle. */
const DEMO_STOPS = [50, 30, 70, 50];
const DEMO_WAIT_MS = 1000;
const DEMO_LEG_MS = 850;

// Pill buttons (as links), uppercase like the headlines.
const pill =
  'inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 font-display text-sm font-semibold tracking-wide uppercase transition duration-200 hover:-translate-y-px active:scale-[0.98] motion-reduce:transform-none';
const pillPrimary = `${pill} shine icon-motion bg-primary-600 text-white shadow-lg shadow-primary-600/30 hover:bg-primary-500`;
const pillOutline = (tone: 'primary' | 'secondary') =>
  `${pill} h-11 border bg-neutral-950/30 text-white backdrop-blur-sm ${
    tone === 'primary'
      ? 'border-primary-400 hover:bg-primary-500/20'
      : 'border-secondary-400 hover:bg-secondary-500/15'
  }`;

/** Decorative product preview: a group table and a match played live, point by point. */
function LivePreview() {
  const live = useLiveGame();
  const sets = live.over ? ['3', '1'] : ['2', '1'];
  return (
    <Card
      aria-hidden="true"
      className="flex flex-col gap-4 border-white/10 bg-neutral-950/75 p-0 shadow-2xl shadow-black/60 backdrop-blur-xl"
    >
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <div>
          <p className="font-display font-semibold text-white">Open Nacional 2026</p>
          <p className="text-xs text-neutral-400">U19 masculino · Grupo 3</p>
        </div>
        <LiveBadge />
      </div>

      <table className="mx-5 text-sm">
        <thead>
          <tr className="text-left text-xs text-neutral-500">
            <th className="pb-2 font-medium">#</th>
            <th className="pb-2 font-medium">Jugador</th>
            <th className="pb-2 text-right font-medium">G</th>
            <th className="pb-2 text-right font-medium">Sets</th>
            <th className="pb-2 text-right font-medium">Pts</th>
          </tr>
        </thead>
        <tbody>
          {GROUP.map((row, index) => (
            <tr key={row.player} className="border-t border-white/10">
              <td className="py-2 text-neutral-500">{index + 1}</td>
              <td className="py-2">
                <span className="flex items-center gap-2 text-neutral-100">
                  <span className={`size-2 rounded-full ${row.dot}`} />
                  {row.player}
                </span>
              </td>
              <td className="py-2 text-right text-neutral-400 tabular-nums">{row.won}</td>
              <td className="py-2 text-right text-neutral-400 tabular-nums">{row.sets}</td>
              <td className="py-2 text-right font-semibold text-white tabular-nums">{row.pts}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="m-5 mt-0 rounded-xl bg-white/5 px-4 py-3">
        <div className="flex items-center justify-between text-xs text-neutral-400">
          <span className="flex items-center gap-1.5">
            <ListOrdered className="size-3.5" />
            Partido #14
          </span>
          <span className={live.over ? 'font-medium text-secondary-300' : 'text-secondary-400'}>
            {live.over ? 'Ganó Carlos Silva 3-1' : '4.º juego'}
          </span>
        </div>
        <div className="mt-2 grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 text-sm">
          <span className="text-white">Carlos Silva</span>
          <span className="flex gap-3 font-mono tabular-nums">
            {LIVE_GAMES.map(([home], i) => (
              <span key={i} className="w-5 text-center text-neutral-200">
                {home}
              </span>
            ))}
            {/* The game being played: each point pops. */}
            <span className="w-5 text-center text-secondary-300">
              <span key={live.a} className="point-pop">
                {live.a}
              </span>
            </span>
            <span className="w-5 text-center font-bold text-white">{sets[0]}</span>
          </span>
          <span className="text-neutral-300">Marcos Ruiz</span>
          <span className="flex gap-3 font-mono tabular-nums">
            {LIVE_GAMES.map(([, away], i) => (
              <span key={i} className="w-5 text-center text-neutral-400">
                {away}
              </span>
            ))}
            <span className="w-5 text-center text-neutral-300">
              <span key={live.b} className="point-pop">
                {live.b}
              </span>
            </span>
            <span className="w-5 text-center font-bold text-neutral-400">{sets[1]}</span>
          </span>
        </div>
      </div>
    </Card>
  );
}

/**
 * Two sports in one frame: drag the handle (or use the arrow keys) to show more of one or the
 * other. A range input does the work, so it's usable with the keyboard and screen readers.
 */
function CompareSports() {
  const [position, setPosition] = useState(50);
  // Once in view (after the frame opens), the divider shows it can be dragged; touching it
  // stops the demo.
  const [frame, seen] = useSeen(0.4);
  const touched = useRef(false);
  useEffect(() => {
    if (!seen || prefersReducedMotion()) return;
    let request = 0;
    const start = performance.now() + DEMO_WAIT_MS;
    const step = (now: number) => {
      if (touched.current) return;
      const legs = (now - start) / DEMO_LEG_MS;
      if (legs >= DEMO_STOPS.length - 1) {
        setPosition(50);
        return;
      }
      if (legs > 0) {
        const leg = Math.floor(legs);
        const from = DEMO_STOPS[leg];
        setPosition(from + (DEMO_STOPS[leg + 1] - from) * smooth(legs - leg));
      }
      request = requestAnimationFrame(step);
    };
    request = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(request);
    };
  }, [seen]);
  const stopDemo = () => {
    touched.current = true;
  };
  return (
    // Each photo has its subject on its own side (the player on the left, the paddles on the
    // right), so both show at the start, with the divider in the middle.
    <div
      ref={frame}
      className="grain relative isolate aspect-[4/5] overflow-hidden rounded-3xl border border-white/10 select-none sm:aspect-video lg:aspect-[2/1]"
    >
      <img
        src={`${PHOTOS}/tenismesa-raquetas.jpg`}
        alt="Dos raquetas de tenis de mesa sobre una mesa azul, junto a la red."
        loading="lazy"
        className="absolute inset-0 size-full origin-[0%_58%] scale-[1.22] object-cover object-[30%_58%]"
      />
      <img
        src={`${PHOTOS}/baloncesto-clavada.jpg`}
        alt="Un jugador de baloncesto vuela hacia el aro en un gimnasio oscuro."
        loading="lazy"
        style={{ clipPath: `inset(0 ${String(100 - position)}% 0 0)` }}
        className="absolute inset-0 size-full object-cover object-[35%_40%]"
      />
      {/* Which sport is which (and whether it is available yet). */}
      <span className="absolute top-4 left-4 rounded-full bg-neutral-950/70 px-3 py-1.5 text-xs font-semibold tracking-wide text-neutral-200 uppercase backdrop-blur-md">
        Baloncesto<span className="hidden sm:inline"> · pronto</span>
      </span>
      <span className="absolute top-4 right-4 flex items-center gap-2 rounded-full bg-neutral-950/70 px-3 py-1.5 text-xs font-semibold tracking-wide text-white uppercase backdrop-blur-md">
        <LiveDot />
        Tenis de mesa<span className="hidden sm:inline"> · disponible</span>
      </span>
      {/* The divider and its round handle. */}
      <div
        aria-hidden="true"
        style={{ left: `${String(position)}%` }}
        className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white"
      >
        <span className="absolute top-1/2 left-1/2 grid size-12 -translate-1/2 grid-cols-2 place-items-center rounded-full bg-white px-1.5 text-neutral-950 shadow-xl">
          <ChevronLeft className="size-4" />
          <ChevronRight className="size-4" />
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={position}
        aria-label="Comparar baloncesto y tenis de mesa"
        onPointerDown={stopDemo}
        onKeyDown={stopDemo}
        onChange={(event) => {
          stopDemo();
          setPosition(Number(event.target.value));
        }}
        className="absolute inset-0 size-full cursor-ew-resize opacity-0"
      />
    </div>
  );
}

export function HomePage() {
  const { openCreateTournament } = useOutletContext<AppLayoutContext>();
  const [stepsRef, stepsSeen] = useSeen(0.4);
  // The stadium photo settles as its section comes in; the floodlights switch on when the
  // closing section is well in view, and its words come in after them.
  const [stadiumRef, stadiumSeen] = useSeen(0.2);
  const [lightsRef, lightsOn] = useSeen(0.35);
  // The fixed frame only where the headline and the balls fit on the screen (not on short
  // phones): elsewhere the hero keeps its still layout and doesn't move.
  const heroContent = useRef<HTMLDivElement>(null);
  const heroFits = useFitsScreen(heroContent);
  // The hero's scroll (0..1): CSS reads it as --progress, the 3D balls through this ref.
  const heroProgress = useRef(0);
  // Once the headline (or the arrow) has faded out it is made inert, so its invisible links
  // can't be clicked or focused. These only change when the scroll crosses those points.
  const [heroCopyGone, setHeroCopyGone] = useState(false);
  const [heroHintGone, setHeroHintGone] = useState(false);
  const { ref: heroRef, still: reducedMotion } = useScrollProgress<HTMLElement>((progress) => {
    const moving = heroFits ? progress : 0;
    heroProgress.current = moving;
    setHeroCopyGone(moving >= 0.4); // .hero-copy is at opacity 0 from 0.42
    setHeroHintGone(moving >= 0.24); // .hero-fade is at opacity 0 from 0.25
  });
  const heroStill = reducedMotion || !heroFits;

  return (
    <>
      {/* Hero: a full-bleed photo that slowly breathes, the poster headline and the calls. It is
          taller than the screen and its frame stays put while it scrolls: the headline leaves,
          the wordmark rises, and the frame closes into a card (see .hero-* in index.css). It goes
          up behind the top bar (-mt-16, see-through at the top) so both read as one; pt-16 keeps
          the content clear of the bar. */}
      <section ref={heroRef} className={`-mt-16 ${heroStill ? '' : 'h-[175svh]'}`}>
        <div
          className={`grain isolate flex items-center overflow-hidden pt-16 ${
            heroStill ? 'relative min-h-svh' : 'hero-frame sticky top-0 h-svh'
          }`}
        >
          <img
            src={`${PHOTOS}/hero-sala-tenis-de-mesa.jpg`}
            alt=""
            fetchPriority="high"
            className="hero-zoom absolute inset-0 -z-20 size-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgb(15_20_48/0.65),rgb(15_20_48/0.92)_75%)]"
          />
          {/* Behind the top bar: its logo and links stay readable. */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 -z-10 h-32 bg-linear-to-b from-canvas/70 to-transparent"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-linear-to-b from-transparent to-canvas"
          />

          {/* The wordmark that comes up from below as the page scrolls (hidden when still). */}
          {!heroStill && (
            <p
              aria-hidden="true"
              className="hero-wordmark pointer-events-none absolute inset-x-0 bottom-[2.5vw] text-center font-poster text-[11.6vw] leading-[0.82] tracking-tight whitespace-nowrap text-white uppercase"
            >
              Tournament System
            </p>
          )}

          {/* The headline on the left, the 3D balls on the right (under the text on a phone). */}
          <div
            ref={heroContent}
            className="page-container grid items-center gap-4 py-16 lg:grid-cols-[1.05fr_1fr] lg:gap-8"
          >
            <div
              inert={!heroStill && heroCopyGone}
              className={`flex flex-col items-center text-center lg:items-start lg:text-left ${
                heroStill ? '' : 'hero-copy'
              }`}
            >
              <p className="inline-flex animate-enter items-center gap-2 rounded-full border border-white/15 bg-neutral-950/50 px-4 py-1.5 text-xs font-semibold tracking-[0.18em] text-neutral-200 uppercase backdrop-blur-md">
                <LiveDot />
                Tenis de mesa · más deportes pronto
              </p>
              <h1
                style={delay(100)}
                className="mt-8 animate-enter font-poster text-[clamp(3.5rem,17vw,11.5rem)] leading-[0.98] tracking-tight text-white uppercase lg:text-[clamp(5rem,8.5vw,10rem)]"
              >
                Del sorteo
                <br />
                <span className="bg-linear-to-r from-primary-300 via-white to-secondary-300 bg-clip-text text-transparent">
                  a la final
                </span>
              </h1>
              <p
                style={delay(200)}
                className="mt-6 animate-enter font-display text-sm font-semibold tracking-[0.35em] text-neutral-200 uppercase italic text-on-photo sm:text-base"
              >
                Grupos · Llaves · Resultados en vivo
              </p>
              <div
                style={delay(300)}
                className="mt-10 flex animate-enter flex-col items-center gap-5 lg:items-start"
              >
                <button type="button" onClick={openCreateTournament} className={pillPrimary}>
                  <LiveDot />
                  Crea tu torneo
                </button>
                <div className="flex flex-wrap justify-center gap-4">
                  <a href="#como-funciona" className={pillOutline('secondary')}>
                    Cómo funciona
                  </a>
                </div>
              </div>
            </div>

            {/* The 3D model: the balls of the sports, over a cobalt and green glow. */}
            <div
              style={delay(250)}
              className={`relative h-80 animate-pop sm:h-[22rem] lg:h-[38rem] ${
                heroStill ? '' : 'hero-balls'
              }`}
            >
              <div
                aria-hidden="true"
                className="absolute inset-[12%] rounded-full bg-[radial-gradient(circle_at_40%_40%,rgb(31_45_230/0.45),rgb(34_197_94/0.18)_55%,transparent_72%)] blur-3xl"
              />
              <Suspense fallback={null}>
                <BallsScene
                  className="absolute inset-0"
                  progress={heroProgress}
                  // The frame moves as the balls follow the scroll (.hero-balls reads --balls).
                  onMotion={(motion) => {
                    heroRef.current?.style.setProperty('--balls', motion.toFixed(4));
                  }}
                />
              </Suspense>
            </div>
          </div>

          <a
            href="#producto"
            aria-label="Ver más"
            inert={!heroStill && heroHintGone}
            className={`absolute bottom-6 left-1/2 -translate-x-1/2 text-neutral-300 hover:text-white ${
              heroStill ? '' : 'hero-fade'
            }`}
          >
            <ChevronDown className="size-6 animate-bounce motion-reduce:animate-none" />
          </a>
        </div>
      </section>

      {/* The product next to a photo: text on the left, the live preview over the photo. */}
      <section id="producto" className="page-container scroll-mt-16 py-24 lg:py-32">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
          <Reveal variant="static">
            <p
              className="reveal-child max-w-md text-lg text-neutral-300"
              style={revealTiming({ i: 0 })}
            >
              Para clubes, ligas, colegios y federaciones: del primer inscrito a la última
              medalla, sin hojas de cálculo.
            </p>
            <h2 className="mt-10 max-w-xl text-4xl leading-[1.05] font-medium sm:text-5xl 2xl:text-6xl">
              <MaskLine step={1}>Tu torneo, de la planilla al celular</MaskLine>
            </h2>
            <ul className="mt-8 grid max-w-xl gap-3 text-neutral-300 sm:grid-cols-2">
              {[
                'Importa la planilla de inscritos',
                'Grupos con cabezas de serie',
                'Desempates calculados solos',
                'Planillas listas para imprimir',
              ].map((item, index) => (
                <li
                  key={item}
                  className="reveal-child flex items-center gap-2 text-sm"
                  style={revealTiming({ i: 3 + index })}
                >
                  <span className="size-1.5 rounded-full bg-secondary-400" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
            <div className="reveal-child mt-10 flex flex-wrap gap-4" style={revealTiming({ i: 8 })}>
              <button type="button" onClick={openCreateTournament} className={pillPrimary}>
                Crear mi torneo
                <ArrowRight className="size-4" aria-hidden="true" />
              </button>
            </div>
          </Reveal>

          <Reveal variant="static" after={120} className="relative">
            <div className="grain reveal-wipe relative aspect-[4/3] overflow-hidden rounded-3xl border border-white/10 sm:aspect-square">
              <img
                src={`${PHOTOS}/saque-tenis-de-mesa.jpg`}
                alt="Un jugador de tenis de mesa, concentrado, con la pelota en la mano a punto de sacar."
                loading="lazy"
                className="reveal-zoom size-full object-cover object-top sm:object-[50%_60%]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-linear-to-t from-primary-950/80 via-primary-950/10 to-transparent"
              />
            </div>
            {/* On a phone the preview sits under the photo, overlapping its bottom a little. */}
            <div
              style={revealTiming({ i: 8 })}
              className="reveal-slide relative mx-3 -mt-20 sm:absolute sm:right-6 sm:bottom-6 sm:mx-0 sm:mt-0 sm:w-[24rem] lg:right-auto lg:-left-20 xl:-left-36 min-[87.5rem]:-left-48 2xl:-left-56"
            >
              <LivePreview />
            </div>
          </Reveal>
        </div>
      </section>

      {/* Drag to compare: one system, any sport. */}
      <section className="page-container pb-24 lg:pb-32">
        <Reveal variant="static" className="mx-auto max-w-2xl text-center">
          <div className="reveal-child" style={revealTiming({ i: 0 })}>
            <Eyebrow>Arrastra para comparar</Eyebrow>
          </div>
          <h2 className="mt-3 text-4xl leading-[1.05] font-medium sm:text-5xl">
            <MaskLine step={1}>Un sistema, cualquier deporte</MaskLine>
          </h2>
          <p className="reveal-child mt-4 text-neutral-400" style={revealTiming({ i: 3 })}>
            Cada deporte con su forma de puntuar: sets en el tenis de mesa, cuartos en el
            baloncesto. El sorteo, las tablas y las llaves funcionan igual.
          </p>
        </Reveal>
        {/* Wider than the page's column: it takes back most of the container's side padding. */}
        <Reveal variant="open" after={150} className="-mx-2 mt-12 sm:-mx-3 lg:-mx-6 2xl:-mx-10">
          <CompareSports />
        </Reveal>
        <div className="mt-10 flex flex-wrap justify-center gap-4">
          <button type="button" onClick={openCreateTournament} className={pillPrimary}>
            Empieza con tenis de mesa
          </button>
          <a href="#deportes" className={pillOutline('secondary')}>
            Ver deportes
          </a>
        </div>
      </section>

      {/* The sports, taking turns by themselves on a full-width frame (see SportsGallery). */}
      <SportsGallery sports={SPORTS} photos={PHOTOS} />

      {/* Full-bleed stadium: everything the tournament needs, live for everyone. */}
      <section ref={stadiumRef} className="grain relative isolate overflow-hidden">
        <img
          src={`${PHOTOS}/estadio-noche.jpg`}
          alt=""
          loading="lazy"
          className={`bg-settle absolute inset-0 -z-20 size-full object-cover ${
            stadiumSeen ? 'settled' : ''
          }`}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-canvas/50 bg-linear-to-r from-canvas via-canvas/85 to-canvas/30 sm:bg-transparent"
        />
        <div className="page-container py-24 text-on-photo lg:py-36">
          <Reveal variant="left" className="max-w-2xl">
            <Eyebrow>Funciones</Eyebrow>
            <h2 className="mt-3 text-4xl leading-[1.05] font-medium sm:text-5xl 2xl:text-6xl">
              Tu torneo, en vivo para todos
            </h2>
            <p className="mt-5 max-w-lg text-lg text-neutral-200">
              Olvídate de las planillas sueltas: la plataforma calcula grupos, desempates y cruces
              por ti, y todos lo siguen desde su celular.
            </p>
          </Reveal>
          <ul className="mt-12 grid max-w-3xl gap-x-10 gap-y-8 sm:grid-cols-2">
            {FEATURES.map(({ title, text, icon: Icon }, index) => (
              <Reveal key={title} as="li" after={index * 90} className="flex gap-4">
                <span className="pulse-ring relative grid size-11 shrink-0 place-items-center rounded-full bg-primary-500/20 text-primary-200 ring-1 ring-primary-400/40 backdrop-blur-md">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-semibold text-white">{title}</h3>
                  <p className="mt-1 text-sm text-neutral-200">{text}</p>
                </div>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      {/* How it works: the page's moment (a line runs through the steps once in view). */}
      <section id="como-funciona" className="page-container scroll-mt-16 py-24 lg:py-32">
        <Reveal variant="static" className="mx-auto max-w-2xl text-center">
          <div className="reveal-child" style={revealTiming({ i: 0 })}>
            <Eyebrow>Cómo funciona</Eyebrow>
          </div>
          <h2 className="mt-3 text-4xl leading-[1.05] font-medium sm:text-5xl">
            <MaskLine step={1}>Listo en tres pasos</MaskLine>
          </h2>
        </Reveal>
        {/* Each step's words rise just as its number pops, following the line. */}
        <ol
          ref={stepsRef}
          className={`reveal relative mx-auto mt-14 grid max-w-6xl gap-8 md:grid-cols-3 ${
            stepsSeen ? 'seen' : ''
          }`}
        >
          {/* From the 1st number's centre to the 3rd's (3 columns, 32px apart). */}
          <span
            aria-hidden="true"
            style={{ left: '28px', right: 'calc((100% - 64px) / 3 - 28px)' }}
            className={`absolute top-7 hidden h-px bg-linear-to-r from-primary-500 via-primary-400/60 to-secondary-500/60 md:block ${
              stepsSeen ? 'draw-line' : 'scale-x-0'
            }`}
          />
          {STEPS.map((step, index) => (
            <li key={step.title} className="relative flex gap-5 md:flex-col">
              <span
                style={stepsSeen ? delay(200 + index * 350) : undefined}
                className={`grid size-14 shrink-0 place-items-center rounded-full bg-primary-600 font-poster text-2xl text-white shadow-lg shadow-primary-600/30 ring-8 ring-neutral-950 ${
                  stepsSeen ? 'animate-pop' : ''
                }`}
              >
                {index + 1}
              </span>
              <div className="reveal-child" style={revealTiming({ after: 260 + index * 350 })}>
                <h3 className="text-xl font-semibold">{step.title}</h3>
                <p className="mt-2 text-neutral-400">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-14 flex flex-wrap justify-center gap-x-8 gap-y-3 text-sm text-neutral-400">
          <span className="flex items-center gap-2">
            <Smartphone className="size-4 text-secondary-400" aria-hidden="true" />
            Resultados desde el celular
          </span>
          <span className="flex items-center gap-2">
            <QrCode className="size-4 text-secondary-400" aria-hidden="true" />
            Código QR para la sede
          </span>
          <span className="flex items-center gap-2">
            <Trophy className="size-4 text-secondary-400" aria-hidden="true" />
            Libro de resultados al final
          </span>
        </div>
      </section>

      {/* Formats */}
      <section className="border-y border-white/5 bg-neutral-900/40">
        <div className="page-container py-24 lg:py-32">
          <Reveal variant="static" className="max-w-2xl">
            <div className="reveal-child" style={revealTiming({ i: 0 })}>
              <Eyebrow>Formatos</Eyebrow>
            </div>
            <h2 className="mt-3 text-4xl leading-[1.05] font-medium sm:text-5xl">
              <MaskLine step={1}>El formato que tu torneo necesita</MaskLine>
            </h2>
          </Reveal>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FORMATS.map(({ name, text, icon: Icon, soon }, index) => (
              <Reveal key={name} variant="tilt" after={index * 110} className="h-full">
                <div
                  className={`lift flex h-full flex-col gap-4 rounded-3xl border bg-neutral-950/60 p-6 ${
                    soon ? 'border-dashed border-white/15' : 'border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Icon className="size-7 text-primary-300" aria-hidden="true" />
                    {soon && (
                      <span className="rounded-full bg-tertiary-500/15 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-tertiary-400 uppercase">
                        Pronto
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg font-semibold">{name}</h3>
                  <p className="text-sm text-neutral-400">{text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-3xl px-4 py-24 sm:px-6 lg:py-32">
        <Reveal variant="static" className="text-center">
          <div className="reveal-child" style={revealTiming({ i: 0 })}>
            <Eyebrow>Preguntas frecuentes</Eyebrow>
          </div>
          <h2 className="mt-3 text-4xl leading-[1.05] font-medium sm:text-5xl">
            <MaskLine step={1}>¿Tienes dudas?</MaskLine>
          </h2>
        </Reveal>
        {/* The rules between the questions are drawn one by one, each question rising after
            its rule. */}
        <Reveal variant="static" className="relative mt-12 flex flex-col">
          {FAQS.map(({ q, a }, index) => (
            <details
              key={q}
              style={revealTiming({ i: index + 1 })}
              className="group draw-rule-top py-5"
            >
              <summary className="reveal-child flex cursor-pointer list-none items-center justify-between gap-4 font-display text-lg font-medium text-white">
                {q}
                <span className="grid size-8 shrink-0 place-items-center rounded-full border border-white/15 text-neutral-400 transition group-open:rotate-180 group-open:border-primary-400 group-open:text-primary-200">
                  <ChevronDown className="size-4" aria-hidden="true" />
                </span>
              </summary>
              <p className="reveal-child mt-3 pr-12 text-neutral-400">{a}</p>
            </details>
          ))}
          <span
            aria-hidden="true"
            style={revealTiming({ i: FAQS.length + 1 })}
            className="draw-rule absolute inset-x-0 bottom-0"
          />
        </Reveal>
      </section>

      {/* Closing call, under the floodlights. */}
      <section ref={lightsRef} className="grain relative isolate overflow-hidden">
        <img
          src={`${PHOTOS}/reflectores.jpg`}
          alt=""
          loading="lazy"
          className={`lights absolute inset-0 -z-20 size-full object-cover ${lightsOn ? 'on' : ''}`}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-linear-to-b from-canvas via-canvas/60 to-canvas"
        />
        <Reveal
          variant="static"
          shown={lightsOn}
          after={750}
          className="page-container flex flex-col items-center py-28 text-center lg:py-40"
        >
          <h2 className="font-poster text-[clamp(3rem,9vw,7.5rem)] leading-[1] tracking-tight text-white uppercase">
            <MaskLine>Enciende las luces</MaskLine>
            <MaskLine step={2}>de tu torneo</MaskLine>
          </h2>
          <p
            className="reveal-child mt-6 max-w-md text-neutral-200 text-on-photo"
            style={revealTiming({ i: 5 })}
          >
            Crea el torneo en minutos. Gratis mientras estamos en construcción.
          </p>
          <div className="reveal-child mt-10" style={revealTiming({ i: 7 })}>
            <button type="button" onClick={openCreateTournament} className={pillPrimary}>
              <LiveDot />
              Crea tu torneo
            </button>
          </div>
        </Reveal>
      </section>

      <footer className="border-t border-white/10">
        <div className="page-container py-14">
          <Reveal variant="static">
            <p className="font-poster text-[clamp(2.5rem,8vw,6rem)] leading-none tracking-tight text-white/90 uppercase">
              <MaskLine>Tournament System</MaskLine>
            </p>
          </Reveal>
          <div className="mt-8 flex flex-wrap items-end justify-between gap-6 text-sm text-neutral-500">
            <div>
              <p className="text-neutral-300 italic">Hecho para quienes organizan.</p>
              <nav aria-label="Enlaces" className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
                <Link to="/mis-torneos" className="hover:text-white">
                  Mis torneos
                </Link>
                <button type="button" onClick={openCreateTournament} className="hover:text-white">
                  Crear torneo
                </button>
                <a href="#como-funciona" className="hover:text-white">
                  Cómo funciona
                </a>
              </nav>
              <LegalLinks className="mt-3 text-neutral-400" />
            </div>
            <div className="max-w-md text-right text-xs">
              <p>© 2026 Tournament System</p>
              <p className="mt-1">Fotos de Unsplash: {PHOTO_CREDITS.join(', ')}.</p>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
