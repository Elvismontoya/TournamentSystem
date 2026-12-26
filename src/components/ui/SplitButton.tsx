import { ChevronDown, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

/** An option of the split button's menu. */
export interface SplitOption {
  label: string;
  /** One line under the label: what it does. */
  description?: string;
  onSelect: () => void;
}

/** Each part: no border of its own (the pill around both has it), lit on hover. */
const part =
  'inline-flex h-full items-center font-display text-sm font-semibold whitespace-nowrap text-neutral-200 transition-colors hover:bg-primary-500/[0.08] hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-400';

/**
 * A toolbar button (as the toolbar's other ones) in one pill: its main action, and at its end
 * an arrow, past a thin line, that opens a menu with the other choices. The menu closes on
 * Escape, on a click outside, or after choosing. Without options, only the main action (the
 * same pill, no arrow).
 */
export function SplitButton({
  icon: Icon,
  label,
  title,
  menuLabel,
  onClick,
  options,
}: {
  icon: LucideIcon;
  label: string;
  /** The main action's tooltip (its long text). */
  title?: string;
  /** What the arrow opens ("Más opciones de impresión"). */
  menuLabel: string;
  onClick: () => void;
  options: SplitOption[];
}) {
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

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
    <div ref={container} className="relative shrink-0">
      <div
        className={`flex h-10 items-stretch overflow-hidden rounded-xl border bg-neutral-900 transition-colors hover:border-primary-400/60 ${
          open ? 'border-primary-400' : 'border-white/10'
        }`}
      >
        <button
          type="button"
          title={title ?? label}
          onClick={onClick}
          className={`${part} gap-2 pl-4 ${options.length > 0 ? 'pr-3' : 'pr-4'}`}
        >
          <Icon className="size-4" aria-hidden="true" />
          {label}
        </button>
        {options.length > 0 && (
          <>
            <span className="my-2.5 w-px bg-white/15" aria-hidden="true" />
            <button
              ref={trigger}
              type="button"
              aria-haspopup="menu"
              aria-expanded={open}
              title={menuLabel}
              onClick={() => {
                setOpen((value) => !value);
              }}
              className={`${part} pr-3 pl-2 ${open ? 'bg-primary-500/10 text-white' : ''}`}
            >
              <ChevronDown
                className={`size-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
              <span className="sr-only">{menuLabel}</span>
            </button>
          </>
        )}
      </div>

      {/* Always here, hidden when closed: it grows from the arrow and goes back into it. */}
      <div
        role="menu"
        aria-label={menuLabel}
        data-closed={open ? undefined : ''}
        className="popover-surface absolute top-full right-0 z-20 mt-2 w-72 origin-top-right overflow-hidden rounded-2xl border border-white/10 bg-neutral-900/95 p-1 shadow-[0_16px_40px_-8px_rgb(0_0_0/0.65)] backdrop-blur-xl"
      >
        {options.map(({ label: text, description, onSelect }) => (
          <button
            key={text}
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onSelect();
            }}
            className="flex w-full flex-col items-start gap-0.5 rounded-lg px-3 py-2 text-left transition-colors hover:bg-neutral-800"
          >
            <span className="text-sm text-neutral-100">{text}</span>
            {description && <span className="text-xs text-neutral-500">{description}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
