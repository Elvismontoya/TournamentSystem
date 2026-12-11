import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  /** "lg" for long forms (e.g. the creation wizard). */
  size?: 'md' | 'lg';
  children: ReactNode;
}

/**
 * Popup built on the native <dialog>: closes with its ✕ button, its own buttons (Cancelar…) or
 * Esc, never with a click outside it (a stray click would lose what was typed). Keeps keyboard
 * focus inside while open.
 */
export function Modal({ open, onClose, title, description, size = 'md', children }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      className={`m-auto w-[calc(100%-2rem)] ${size === 'lg' ? 'max-w-3xl' : 'max-w-xl'} max-h-[calc(100dvh-2rem)] animate-pop overflow-y-auto overscroll-contain rounded-3xl border border-white/10 bg-neutral-900 p-0 text-neutral-200 shadow-2xl shadow-black/60 backdrop:bg-black/75 backdrop:backdrop-blur-sm`}
    >
      <div className="p-6 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id={titleId}
              className="font-poster text-3xl leading-none tracking-tight text-white uppercase"
            >
              {title}
            </h2>
            {description && <p className="mt-2 text-sm text-neutral-400">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="grid size-9 shrink-0 place-items-center rounded-full border border-white/10 text-neutral-400 hover:border-white/30 hover:text-white"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        <div className="mt-5">{children}</div>
      </div>
    </dialog>
  );
}
