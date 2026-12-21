import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  /** "lg" for long forms; "xl" for a form with a side column (the creation wizard). */
  size?: 'md' | 'lg' | 'xl';
  /** A photo across the top with the title over it (the creation wizard: the sport's). */
  media?: string;
  children: ReactNode;
}

const WIDTH = { md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' } as const;

/**
 * Popup built on the native <dialog> (on a phone, a sheet on the bottom edge: index.css): closes with its ✕ button, its own buttons (Cancelar…) or
 * Esc, never with a click outside it (a stray click would lose what was typed). Keeps keyboard
 * focus inside while open.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  size = 'md',
  media,
  children,
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const closeButton = (className: string) => (
    <button
      type="button"
      onClick={onClose}
      aria-label="Cerrar"
      className={`grid size-9 shrink-0 place-items-center rounded-full border text-neutral-400 hover:text-white ${className}`}
    >
      <X className="size-5" aria-hidden="true" />
    </button>
  );

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      className={`m-auto w-[calc(100%-2rem)] ${WIDTH[size]} modal-surface max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain rounded-3xl border border-white/10 bg-neutral-900 p-0 text-neutral-200 shadow-2xl shadow-black/60 max-sm:mb-0 max-sm:max-h-[calc(100dvh-2.5rem)] max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none max-sm:border-b-0 max-sm:pb-[env(safe-area-inset-bottom)]`}
    >
      {media && (
        <div className="grain relative isolate flex h-36 items-end overflow-hidden px-6 pb-5 sm:h-44 sm:px-7">
          {/* A new photo (another sport) fades in over the last one. */}
          <img
            key={media}
            src={media}
            alt=""
            className="absolute inset-0 -z-20 size-full animate-[fade-in_500ms_ease-out] object-cover motion-reduce:animate-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-linear-to-t from-neutral-900 via-neutral-900/55 to-neutral-900/10"
          />
          <h2
            id={titleId}
            className="font-poster text-4xl leading-none tracking-tight text-white uppercase drop-shadow-lg sm:text-5xl"
          >
            {title}
          </h2>
          <div className="absolute top-4 right-4">
            {closeButton(
              'border-white/15 bg-neutral-950/50 backdrop-blur-md hover:border-white/40',
            )}
          </div>
        </div>
      )}
      <div className="p-6 sm:p-7">
        {media ? (
          description && <p className="mb-5 text-sm text-neutral-400">{description}</p>
        ) : (
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h2
                id={titleId}
                className="font-poster text-3xl leading-none tracking-tight text-white uppercase"
              >
                {title}
              </h2>
              {description && <p className="mt-2 text-sm text-neutral-400">{description}</p>}
            </div>
            {closeButton('border-white/10 hover:border-white/30')}
          </div>
        )}
        {children}
      </div>
    </dialog>
  );
}
