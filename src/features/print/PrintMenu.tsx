import { Printer } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { iconButtonClass } from '../../components/ui/buttonStyles.ts';

export interface PrintOption {
  label: string;
  /** One line under the label: what gets printed. */
  description?: string;
  onSelect: () => void;
}

/**
 * A single «Imprimir» button that opens a menu to choose what to print (the whole bracket,
 * a match…). Closes on Escape, on a click outside, or after choosing.
 */
export function PrintMenu({ options }: { options: PrintOption[] }) {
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
    <div ref={container} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        title="Imprimir"
        onClick={() => {
          setOpen((value) => !value);
        }}
        className={`${iconButtonClass} ${open ? 'border-primary-400! text-white!' : ''}`}
      >
        {/* Icon only: the label goes to the tooltip and screen readers. */}
        <Printer className="size-4" aria-hidden="true" />
        <span className="sr-only">Imprimir</span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Qué imprimir"
          className="absolute right-0 z-20 mt-2 w-64 animate-pop overflow-hidden rounded-2xl border border-white/10 bg-neutral-900/95 py-1.5 shadow-2xl shadow-black/60 backdrop-blur-xl"
        >
          {options.map(({ label, description, onSelect }) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onSelect();
              }}
              className="flex w-full flex-col items-start gap-0.5 px-4 py-2.5 text-left transition-colors hover:bg-neutral-800"
            >
              <span className="text-sm text-neutral-100">{label}</span>
              {description && <span className="text-xs text-neutral-500">{description}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
