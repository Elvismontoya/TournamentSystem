import { Ellipsis, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useResolvedPath } from 'react-router-dom';
import { SegmentedIndicator } from '../components/ui/SegmentedIndicator.tsx';

export interface SectionLink {
  to: string;
  label: string;
  icon: LucideIcon;
}

/** The sections always on the bar (the most used); the rest go under «Más». */
const ON_BAR = ['.', 'participantes', 'grupos', 'partidos'];

/**
 * A tournament's sections on a phone: a bar fixed at the bottom, where the thumb is (as phone
 * apps do), with the four most used and «Más», which opens the others above it. The section
 * shown is lit, with a line on top that slides from one section to the next; «Más» is lit (and
 * takes the line) when the section shown is one of its own.
 * The section's content keeps room for the bar (and the toasts sit above it): index.css,
 * has-tab-bar. From md up the sections stay at the top or the side (TournamentLayout).
 */
export function SectionTabBar({ sections }: { sections: SectionLink[] }) {
  const onBar = ON_BAR.flatMap((to) => sections.filter((section) => section.to === to));
  const more = sections.filter((section) => !ON_BAR.includes(section.to));
  const { pathname } = useLocation();
  const base = useResolvedPath('.').pathname.replace(/\/$/, '');
  const inMore = more.some(
    (section) =>
      pathname === `${base}/${section.to}` || pathname.startsWith(`${base}/${section.to}/`),
  );
  // Open on the page it was opened on: going to another section closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    document.documentElement.classList.add('has-tab-bar');
    return () => {
      document.documentElement.classList.remove('has-tab-bar');
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpenOn(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenOn(null);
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

  const item = (lit: boolean) =>
    `relative flex min-w-0 flex-col items-center gap-1 px-1 pt-2.5 pb-2 text-[11px] font-medium transition-colors active:bg-white/5 ${
      lit ? 'text-white [&>svg]:text-primary-300' : 'text-neutral-400'
    }`;

  return (
    <nav
      aria-label="Secciones del torneo"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.07] bg-canvas/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden print:hidden"
    >
      <div ref={container} className="relative grid grid-cols-5">
        {/* The line on top of the section shown: a clear tile as wide as it, its line drawn
            by ::before, sliding to the next section. Nothing under it when none is on the bar. */}
        <SegmentedIndicator
          active={pathname}
          selector=':scope > [aria-current="page"], :scope > [data-segment-active="true"]'
          className="rounded-none before:absolute before:inset-x-5 before:top-0 before:h-0.5 before:rounded-full before:bg-primary-400"
        />
        {onBar.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '.'}
            viewTransition
            className={({ isActive }) => item(isActive)}
          >
            <Icon className="size-5" aria-hidden="true" />
            <span className="max-w-full truncate">{label}</span>
          </NavLink>
        ))}
        {more.length > 0 && (
          <>
            <button
              ref={trigger}
              type="button"
              aria-haspopup="menu"
              aria-expanded={open}
              data-segment-active={inMore}
              onClick={() => {
                setOpenOn(open ? null : pathname);
              }}
              className={item(inMore || open)}
            >
              <Ellipsis className="size-5" aria-hidden="true" />
              Más
            </button>
            {/* Always here, hidden when closed: it grows up from «Más» and goes back into it. */}
            <div
              role="menu"
              aria-label="Más secciones"
              data-closed={open ? undefined : ''}
              className="popover-surface from-below absolute right-2 bottom-full mb-2 w-60 origin-bottom-right overflow-hidden rounded-2xl border border-white/10 bg-neutral-900/95 p-1 shadow-[0_16px_40px_-8px_rgb(0_0_0/0.65)] backdrop-blur-xl"
            >
              {more.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  role="menuitem"
                  viewTransition
                  onClick={() => {
                    setOpenOn(null);
                  }}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                      isActive ? 'bg-white/[0.08] text-white' : 'text-neutral-200 active:bg-white/5'
                    }`
                  }
                >
                  <Icon className="size-4.5 shrink-0" aria-hidden="true" />
                  {label}
                </NavLink>
              ))}
            </div>
          </>
        )}
      </div>
    </nav>
  );
}
