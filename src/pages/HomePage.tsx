import {
  ArrowRight,
  ChevronDown,
  CircleDot,
  Goal,
  Layers,
  ListOrdered,
  Medal,
  Network,
  QrCode,
  Repeat,
  Share2,
  Shuffle,
  Smartphone,
  Table2,
  Trophy,
  Volleyball,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { LiveBadge } from '../components/LiveBadge.tsx';
import { Button } from '../components/ui/Button.tsx';
import { Card } from '../components/ui/Card.tsx';
import type { AppLayoutContext } from '../layouts/AppLayout.tsx';

// Mockup: informative landing page. The platform is for any sport; the examples
// (hero preview, sample texts) use table tennis. All content is fixed marketing text.

// For now only table tennis (individual) is available; the other sports are shown dimmed.
const SPORTS: { name: string; icon: LucideIcon; detail: string; available?: boolean }[] = [
  {
    name: 'Tenis de mesa',
    icon: Table2,
    detail: 'Individual · grupos y llaves, al mejor de 3, 5 o 7 sets',
    available: true,
  },
  { name: 'Fútbol', icon: Goal, detail: 'Empates y tabla 3 / 1 / 0' },
  { name: 'Baloncesto', icon: CircleDot, detail: 'Puntos por cuarto y prórroga' },
  { name: 'Voleibol', icon: Volleyball, detail: 'Sets con puntuación 3/0 y 2/1' },
];

const FEATURES: { title: string; text: string; icon: LucideIcon; tone: string }[] = [
  {
    title: 'Sorteo con cabezas de serie',
    text: 'Reparte a los participantes en grupos según su ranking para que los mejores no se crucen antes de tiempo.',
    icon: Shuffle,
    tone: 'bg-primary-500/15 text-primary-300',
  },
  {
    title: 'Llaves que avanzan solas',
    text: 'Carga el resultado y el ganador pasa a la ronda siguiente, con byes automáticos, hasta el campeón.',
    icon: Trophy,
    tone: 'bg-tertiary-500/15 text-tertiary-400',
  },
  {
    title: 'Resultados en vivo',
    text: 'Carga goles, puntos o el marcador juego a juego (11-8, 9-11…) desde el celular. Tablas y llaves se actualizan solas.',
    icon: Zap,
    tone: 'bg-secondary-500/15 text-secondary-400',
  },
  {
    title: 'Comparte con un link',
    text: 'Cada torneo tiene su página pública con enlace y código QR para la sede. Nadie necesita cuenta.',
    icon: Share2,
    tone: 'bg-primary-500/15 text-primary-300',
  },
];

const STEPS = [
  {
    title: 'Crea el torneo',
    text: 'Elige deporte, formato y fechas. Por ejemplo: tenis de mesa individual, al mejor de 5 sets.',
  },
  {
    title: 'Inscribe y sortea',
    text: 'Añade jugadores, parejas o equipos y sortea los grupos con cabezas de serie.',
  },
  {
    title: 'Juega y comparte',
    text: 'Carga los resultados y comparte el link para que todos sigan el torneo en vivo.',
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
    a: 'Por ahora, torneos individuales (un jugador contra otro). Dobles y equipos llegarán más adelante.',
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
    a: 'Tú lo eliges: al mejor de 1, 3, 5, 7 o 9 sets, por separado para los grupos y para las llaves. Los sets son a 11 puntos con 2 de diferencia, y también se puede cambiar.',
  },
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

/** True once the element has come into view (it stays true). */
function useSeen<T extends Element>(): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || seen) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setSeen(true);
      },
      { threshold: 0.4 },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [seen]);
  return [ref, seen];
}

/** Delay of each hero part's entrance (staggered, once on load). */
const delay = (ms: number) => ({ animationDelay: `${String(ms)}ms` });

function SectionHeading({
  eyebrow,
  title,
  text,
}: {
  eyebrow: string;
  title: string;
  text?: string;
}) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="font-display text-sm font-semibold tracking-wider text-primary-300 uppercase">
        {eyebrow}
      </p>
      <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">{title}</h2>
      {text && <p className="mt-3 text-neutral-400">{text}</p>}
    </div>
  );
}

/** Decorative product preview for the hero: a group table and a match played live, point by point. */
function HeroPreview() {
  const live = useLiveGame();
  const sets = live.over ? ['3', '1'] : ['2', '1'];
  return (
    <div className="relative" aria-hidden="true">
      <div className="absolute -inset-6 rounded-[2rem] bg-primary-600/20 blur-3xl" />
      <Card className="relative flex flex-col gap-4 bg-neutral-900/80 p-0 backdrop-blur-md">
        <div className="flex items-center justify-between border-b border-neutral-800 px-5 py-4">
          <div>
            <p className="font-display font-semibold text-white">Open Nacional 2026</p>
            <p className="text-xs text-neutral-400">Individual masculino · Grupo A</p>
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
              <tr key={row.player} className="border-t border-neutral-800">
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

        <div className="m-5 mt-0 rounded-xl bg-neutral-850 px-4 py-3">
          <div className="flex items-center justify-between text-xs text-neutral-400">
            <span className="flex items-center gap-1.5">
              <ListOrdered className="size-3.5" />
              Grupo 3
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
    </div>
  );
}

export function HomePage() {
  const { openCreateTournament } = useOutletContext<AppLayoutContext>();
  const [stepsRef, stepsSeen] = useSeen<HTMLOListElement>();

  return (
    <>
      {/* Hero (the lights behind it are the whole app's background, AppLayout). */}
      <section className="relative border-b border-neutral-800/70">
        <div className="page-container relative grid items-center gap-12 py-16 lg:grid-cols-2 lg:py-24 2xl:gap-20">
          <div>
            <p className="inline-flex animate-enter items-center gap-2 rounded-full border border-neutral-800 bg-neutral-900 px-3 py-1 text-xs text-neutral-300">
              <span className="size-1.5 rounded-full bg-secondary-500" aria-hidden="true" />
              Tenis de mesa · Fútbol · Baloncesto · Voleibol y más
            </p>
            <h1
              style={delay(90)}
              className="mt-5 animate-enter text-4xl leading-tight font-medium sm:text-5xl 2xl:text-6xl"
            >
              Organiza tu torneo: <span className="text-primary-300">grupos</span>, llaves y{' '}
              <span className="text-secondary-400">resultados en vivo</span>
            </h1>
            <p style={delay(180)} className="mt-5 max-w-xl animate-enter text-lg text-neutral-400">
              Del sorteo a la final en un solo lugar, para cualquier deporte. Inscribe a los
              participantes, sortea los grupos y las llaves, carga resultados desde el celular y
              comparte todo con un enlace.
            </p>
            <div style={delay(270)} className="mt-8 flex animate-enter flex-wrap gap-3">
              <Button onClick={openCreateTournament} className="h-11 px-5 text-base">
                Crear mi torneo
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
              <Link
                to="/mis-torneos"
                className="inline-flex h-11 items-center rounded-lg border border-neutral-700 px-5 font-display font-medium text-neutral-100 hover:bg-neutral-800"
              >
                Ver mis torneos
              </Link>
            </div>
            <p style={delay(340)} className="mt-6 animate-enter text-sm text-neutral-500">
              Para clubes, ligas, colegios, federaciones y torneos abiertos.
            </p>
          </div>

          <div style={delay(220)} className="animate-pop">
            <HeroPreview />
          </div>
        </div>
      </section>

      {/* Sports */}
      <section aria-label="Deportes" className="border-b border-neutral-800 bg-neutral-900/50">
        <ul className="page-container grid grid-cols-2 gap-px lg:grid-cols-4">
          {SPORTS.map(({ name, icon: Icon, detail, available }) => (
            <li
              key={name}
              className={`flex items-center gap-3 py-6 ${available ? '' : 'opacity-40 grayscale'}`}
            >
              <span
                className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                  available
                    ? 'bg-primary-500/20 text-primary-300 ring-1 ring-primary-500/40'
                    : 'bg-neutral-800 text-neutral-400'
                }`}
              >
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-display font-semibold text-white">
                  {name}
                  {available ? (
                    <span className="rounded-full bg-secondary-500/15 px-2 py-0.5 text-[11px] font-medium text-secondary-400">
                      Disponible
                    </span>
                  ) : (
                    <span className="rounded-full bg-neutral-800 px-2 py-0.5 text-[11px] font-medium text-neutral-400">
                      Próximamente
                    </span>
                  )}
                </p>
                <p className={`text-xs ${available ? 'text-neutral-300' : 'text-neutral-400'}`}>
                  {detail}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Features */}
      <section className="page-container py-20">
        <SectionHeading
          eyebrow="Funciones"
          title="Todo lo que necesita tu torneo"
          text="Olvídate de las planillas: la plataforma calcula grupos, desempates y cruces por ti."
        />
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ title, text, icon: Icon, tone }) => (
            <Card
              key={title}
              className="group flex flex-col gap-3 transition-colors duration-200 hover:border-neutral-700"
            >
              {/* The icon answers the pointer: it grows a little and lights up. */}
              <span
                className={`grid size-10 place-items-center rounded-xl transition-transform duration-200 ease-out group-hover:scale-110 motion-reduce:transform-none ${tone}`}
              >
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="font-semibold">{title}</h3>
              <p className="text-sm text-neutral-400">{text}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-neutral-800 bg-neutral-900/50">
        <div className="page-container py-20">
          <SectionHeading eyebrow="Cómo funciona" title="Tu torneo listo en tres pasos" />
          {/* The page's moment: when the steps come into view, a line runs through them and
              their numbers light up one after another (once). */}
          <ol ref={stepsRef} className="relative mt-12 grid gap-6 md:grid-cols-3">
            {/* From the 1st number's centre to the 3rd's (3 columns, 24px apart): it only joins
                the numbers, never crosses the text below them. */}
            <span
              aria-hidden="true"
              style={{ left: '20px', right: 'calc((100% - 48px) / 3 - 20px)' }}
              className={`absolute top-5 hidden h-px bg-linear-to-r from-primary-500 via-primary-400/60 to-secondary-500/60 md:block ${
                stepsSeen ? 'draw-line' : 'scale-x-0'
              }`}
            />
            {STEPS.map((step, index) => (
              <li key={step.title} className="relative flex gap-4 md:flex-col">
                <span
                  style={stepsSeen ? delay(200 + index * 350) : undefined}
                  className={`grid size-10 shrink-0 place-items-center rounded-full bg-primary-600 font-display font-bold text-white shadow-lg shadow-primary-600/30 ring-4 ring-neutral-950 ${
                    stepsSeen ? 'animate-pop' : ''
                  }`}
                >
                  {index + 1}
                </span>
                <div>
                  <h3 className="font-semibold">{step.title}</h3>
                  <p className="mt-1 text-sm text-neutral-400">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-12 flex flex-wrap justify-center gap-6 text-sm text-neutral-400">
            <span className="flex items-center gap-2">
              <Smartphone className="size-4 text-secondary-400" aria-hidden="true" />
              Resultados desde el celular
            </span>
            <span className="flex items-center gap-2">
              <QrCode className="size-4 text-secondary-400" aria-hidden="true" />
              Código QR para la sede
            </span>
            <span className="flex items-center gap-2">
              <Medal className="size-4 text-secondary-400" aria-hidden="true" />
              Reglas de puntuación por deporte
            </span>
          </div>
        </div>
      </section>

      {/* Formats */}
      <section className="page-container py-20">
        <SectionHeading
          eyebrow="Formatos"
          title="El formato que tu torneo necesita"
          text="Combina fases y deja que el sistema arme los cruces y desempates."
        />
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FORMATS.map(({ name, text, icon: Icon, soon }) => (
            <Card key={name} className={`flex flex-col gap-3 ${soon ? 'border-dashed' : ''}`}>
              <div className="flex items-center justify-between">
                <Icon className="size-6 text-primary-300" aria-hidden="true" />
                {soon && (
                  <span className="rounded-full bg-tertiary-500/15 px-2 py-0.5 text-xs font-medium text-tertiary-400">
                    Próximamente
                  </span>
                )}
              </div>
              <h3 className="font-semibold">{name}</h3>
              <p className="text-sm text-neutral-400">{text}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-neutral-800">
        <div className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
          <SectionHeading eyebrow="Preguntas frecuentes" title="¿Tienes dudas?" />
          <div className="mt-10 flex flex-col gap-3">
            {FAQS.map(({ q, a }) => (
              <details
                key={q}
                className="group rounded-xl border border-neutral-800 bg-neutral-900 px-5 py-4"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display font-medium text-white">
                  {q}
                  <ChevronDown
                    className="size-5 shrink-0 text-neutral-500 transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <p className="mt-3 text-sm text-neutral-400">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-neutral-800">
        <div className="page-container flex flex-wrap items-center justify-between gap-4 py-8 text-sm text-neutral-500">
          <span className="flex items-center gap-2 font-display text-neutral-300">
            <Trophy className="size-4 text-primary-400" aria-hidden="true" />
            Tournament System
          </span>
          <span>© 2026 Tournament System</span>
        </div>
      </footer>
    </>
  );
}
