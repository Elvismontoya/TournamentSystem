import { LogIn, Menu, Plus, Trophy, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { PUBLIC_HOME } from '../api/public.ts';
import { useAuth } from '../features/auth/authContext.ts';
import { UserMenu } from './UserMenu.tsx';

interface TopBarProps {
  onLogin: () => void;
  /** Opens the creation wizard (without a session, the login first). */
  onCreate: () => void;
  onLogout: () => void;
}

/** The home page's sections, in their order on the page. */
const SECTIONS = [
  { id: 'producto', label: 'Producto' },
  { id: 'deportes', label: 'Deportes' },
  { id: 'como-funciona', label: 'Cómo funciona' },
] as const;

type SectionId = (typeof SECTIONS)[number]['id'];

/** Past the very top of the page: the bar takes its background. */
function useScrolled(): boolean {
  const [scrolled, setScrolled] = useState(() => window.scrollY > 8);
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 8);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
    };
  }, []);
  return scrolled;
}

/** On the home page, the section crossing the middle of the screen (none between them). */
function useActiveSection(home: boolean): SectionId | null {
  const [active, setActive] = useState<SectionId | null>(null);
  useEffect(() => {
    if (!home) return;
    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        }
        setActive(SECTIONS.find((section) => visible.has(section.id))?.id ?? null);
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    for (const { id } of SECTIONS) {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    }
    return () => {
      observer.disconnect();
    };
  }, [home]);
  return home ? active : null;
}

/**
 * A link to a section of the home page ("/#producto"): the router doesn't scroll to it by
 * itself, so the page scrolls there once the home page is shown (also from another page).
 */
function useScrollToHash(): void {
  const { pathname, hash, key } = useLocation();
  useEffect(() => {
    if (pathname !== '/' || !hash) return;
    const frame = requestAnimationFrame(() => {
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      document
        .getElementById(decodeURIComponent(hash.slice(1)))
        ?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [pathname, hash, key]);
}

const pill =
  'flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 font-display text-xs font-semibold tracking-wider uppercase transition-colors';

export function TopBar({ onLogin, onCreate, onLogout }: Readonly<TopBarProps>) {
  const { user, checking } = useAuth();
  const { pathname } = useLocation();
  const scrolled = useScrolled();
  const active = useActiveSection(pathname === '/');
  useScrollToHash();

  return (
    <header
      className={`sticky top-0 z-20 transition-[background-color,box-shadow] duration-300 ${
        scrolled
          ? 'edge-fade bg-canvas/85 backdrop-blur-xl [--edge:rgb(15_20_48/0.85)]'
          : 'bg-transparent'
      }`}
    >
      <div className="page-container flex h-16 items-center gap-3">
        {/* The name as a poster wordmark, like the home page's headlines. */}
        <Link to="/" className="flex shrink-0 items-center gap-2.5">
          <span
            className={`grid size-9 place-items-center rounded-full bg-primary-600 text-white shadow-lg shadow-primary-600/30 transition-transform duration-300 ${
              scrolled ? 'scale-90' : ''
            }`}
          >
            <Trophy className="size-4.5" aria-hidden="true" />
          </span>
          <span className="hidden font-poster text-2xl leading-none tracking-tight text-white uppercase sm:block">
            Tournament<span className="text-primary-300"> System</span>
          </span>
        </Link>

        {/* The sections only where they fit on one line beside the actions (a session adds
            «Mis torneos»): narrower screens open them from the menu button. */}
        <nav aria-label="Secciones" className="hidden flex-1 justify-center xl:flex">
          <ul className="flex items-center gap-1">
            {SECTIONS.map(({ id, label }) => (
              <li key={id}>
                <SectionLink id={id} label={label} active={active === id} />
              </li>
            ))}
            <li>
              <ResultsLink />
            </li>
          </ul>
        </nav>

        <nav aria-label="Principal" className="ml-auto flex items-center gap-2 sm:gap-3 xl:ml-0">
          {user && (
            <NavLink
              to="/mis-torneos"
              className={({ isActive }) =>
                `${pill} hidden sm:flex ${
                  isActive
                    ? 'bg-white/10 text-white'
                    : 'text-neutral-300 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              <span className="size-1.5 rounded-full bg-secondary-400" aria-hidden="true" />
              Mis torneos
            </NavLink>
          )}

          {/* While a saved session is being confirmed, nothing (no flash of «Iniciar sesión»). */}
          {!checking && (
            <>
              <button
                type="button"
                onClick={onCreate}
                aria-label="Crear torneo"
                className={`${pill} shine icon-motion bg-primary-600 px-2.5 text-white shadow-lg shadow-primary-600/30 hover:bg-primary-500 sm:px-4`}
              >
                <Plus className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">Crear torneo</span>
              </button>
              {user ? (
                <UserMenu user={user} onLogout={onLogout} />
              ) : (
                <button
                  type="button"
                  onClick={onLogin}
                  className={`${pill} text-neutral-200 ring-1 ring-white/15 hover:bg-white/5 hover:text-white`}
                >
                  <LogIn className="size-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Iniciar sesión</span>
                  <span className="sm:hidden">Entrar</span>
                </button>
              )}
            </>
          )}

          <MobileMenu active={active} showMine={Boolean(user)} />
        </nav>
      </div>

      {/* A thin cobalt-to-green line under the bar once the page scrolls under it. */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 bottom-0 h-px bg-[linear-gradient(90deg,transparent,var(--color-primary-400),var(--color-secondary-400),transparent)] transition-opacity duration-300 ${
          scrolled ? 'opacity-70' : 'opacity-0'
        }`}
      />
    </header>
  );
}

function SectionLink({
  id,
  label,
  active,
  onClick,
  block = false,
}: Readonly<{
  id: SectionId;
  label: string;
  active: boolean;
  onClick?: () => void;
  block?: boolean;
}>) {
  return (
    <Link
      to={{ pathname: '/', hash: id }}
      onClick={onClick}
      aria-current={active ? 'location' : undefined}
      className={`${pill} ${block ? 'w-full rounded-xl py-3' : ''} ${
        active ? 'bg-white/10 text-white' : 'text-neutral-300 hover:bg-white/5 hover:text-white'
      }`}
    >
      <span
        className={`size-1.5 rounded-full transition-colors ${active ? 'bg-primary-300' : 'bg-transparent'}`}
        aria-hidden="true"
      />
      {label}
    </Link>
  );
}

/**
 * The public results of every public tournament (their own pages, for players and spectators):
 * an orange dot, the colour of what is live there.
 */
function ResultsLink({
  onClick,
  block = false,
}: Readonly<{ onClick?: () => void; block?: boolean }>) {
  return (
    <Link
      to={PUBLIC_HOME}
      onClick={onClick}
      className={`${pill} ${block ? 'w-full rounded-xl py-3' : ''} text-neutral-300 hover:bg-white/5 hover:text-white`}
    >
      <span className="size-1.5 rounded-full bg-tertiary-400" aria-hidden="true" />
      Resultados
    </Link>
  );
}

/**
 * Below a wide screen, the home page's sections (and «Mis torneos») in a panel under the bar.
 * Closes on Escape, on a click outside, or after choosing.
 */
function MobileMenu({
  active,
  showMine,
}: Readonly<{ active: SectionId | null; showMine: boolean }>) {
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={container} className="xl:hidden">
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls="menu-secciones"
        aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
        onClick={() => {
          setOpen((value) => !value);
        }}
        className="grid size-9 place-items-center rounded-full text-neutral-200 ring-1 ring-white/15 transition-colors hover:bg-white/5 hover:text-white"
      >
        {open ? (
          <X className="size-4" aria-hidden="true" />
        ) : (
          <Menu className="size-4" aria-hidden="true" />
        )}
      </button>

      {/* Always here, hidden when closed: it unfolds from under the bar and folds back. */}
      <div
        id="menu-secciones"
        data-closed={open ? undefined : ''}
        className="popover-surface absolute inset-x-0 top-full z-10 origin-top border-b border-white/10 bg-canvas/95 shadow-2xl shadow-black/50 backdrop-blur-xl"
      >
        <ul className="page-container flex flex-col gap-1 py-3">
          {SECTIONS.map(({ id, label }) => (
            <li key={id}>
              <SectionLink id={id} label={label} active={active === id} onClick={close} block />
            </li>
          ))}
          <li>
            <ResultsLink onClick={close} block />
          </li>
          {showMine && (
            <li className="mt-1 border-t border-white/10 pt-2 sm:hidden">
              <NavLink
                to="/mis-torneos"
                onClick={close}
                className={({ isActive }) =>
                  `${pill} w-full rounded-xl py-3 ${
                    isActive
                      ? 'bg-white/10 text-white'
                      : 'text-neutral-300 hover:bg-white/5 hover:text-white'
                  }`
                }
              >
                <span className="size-1.5 rounded-full bg-secondary-400" aria-hidden="true" />
                Mis torneos
              </NavLink>
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
