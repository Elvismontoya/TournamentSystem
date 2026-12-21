import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { ToastContext, type Toast, type ToastApi, type ToastTone } from './toastContext.ts';

/** Id of the last toast shown (ids only need to be unique). */
let lastId = 0;

/** How long each kind stays on screen (errors a bit longer, to read them). */
const DURATION: Record<ToastTone, number> = { success: 5000, info: 5000, error: 8000 };

const TONE: Record<
  ToastTone,
  { icon: typeof Info; style: string; iconStyle: string; timer: string }
> = {
  success: {
    icon: CircleCheck,
    style: 'bg-[radial-gradient(ellipse_at_top_left,rgb(34_197_94/0.14),transparent_60%)]',
    iconStyle: 'bg-secondary-500/15 text-secondary-300 ring-secondary-400/30',
    timer: 'bg-secondary-400/70',
  },
  error: {
    icon: CircleAlert,
    style: 'bg-[radial-gradient(ellipse_at_top_left,rgb(239_68_68/0.16),transparent_60%)]',
    iconStyle: 'bg-red-500/15 text-red-300 ring-red-400/30',
    timer: 'bg-red-400/70',
  },
  info: {
    icon: Info,
    style: 'bg-[radial-gradient(ellipse_at_top_left,rgb(61_79_240/0.18),transparent_60%)]',
    iconStyle: 'bg-primary-500/15 text-primary-200 ring-primary-400/30',
    timer: 'bg-primary-400/70',
  },
};

/** How long a toast takes to leave (index.css, toast-row) before it is taken away. */
const LEAVE_MS = 280;

const subscribeVisibility = (onChange: () => void) => {
  document.addEventListener('visibilitychange', onChange);
  return () => {
    document.removeEventListener('visibilitychange', onChange);
  };
};

/** The page is out of sight (another tab, the phone locked). */
function usePageHidden(): boolean {
  return useSyncExternalStore(subscribeVisibility, () => document.visibilityState === 'hidden');
}

/**
 * A toast: it closes by itself after its time, which stops running while the pointer is on it,
 * the keyboard is in it or the page is out of sight (so nobody misses one, an error above all),
 * and goes on from where it was. It leaves the way it came, to the right, and the ones above it
 * close the gap.
 */
function ToastItem({ toast, onClose }: { toast: Toast; onClose: (id: number) => void }) {
  const { icon: Icon, style, iconStyle, timer: timerStyle } = TONE[toast.tone];
  const [leaving, setLeaving] = useState(false);
  const [held, setHeld] = useState(false);
  const hidden = usePageHidden();
  const paused = held || hidden;
  // The time it still has to stay (it shrinks each time it runs and stops).
  const left = useRef(DURATION[toast.tone]);
  const close = () => {
    setLeaving(true);
  };

  useEffect(() => {
    if (leaving || paused) return;
    const started = Date.now();
    const timer = setTimeout(() => {
      setLeaving(true);
    }, left.current);
    return () => {
      clearTimeout(timer);
      left.current -= Date.now() - started;
    };
  }, [leaving, paused]);

  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => {
      onClose(toast.id);
    }, LEAVE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [leaving, onClose, toast.id]);

  return (
    <li
      data-leaving={leaving ? '' : undefined}
      onPointerEnter={() => {
        setHeld(true);
      }}
      onPointerLeave={() => {
        setHeld(false);
      }}
      onFocus={() => {
        setHeld(true);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setHeld(false);
      }}
      className="toast-row"
    >
      {/* Clipped only while folding away (it is fading out then): its shadow shows the rest
          of the time. */}
      <div className={`min-h-0 pb-2 ${leaving ? 'overflow-hidden' : ''}`}>
        <div className="surface relative isolate flex animate-slide-in items-start gap-3 overflow-hidden rounded-2xl border px-3.5 py-3 text-sm [--surface-shadow:0_16px_40px_-12px_rgb(0_0_0/0.75)]">
          {/* A soft light of its tone (green, red, blue) from the corner of its icon. */}
          <span aria-hidden="true" className={`absolute inset-0 -z-10 ${style}`} />
          {/* The time left: the line empties until the toast closes by itself (index.css). */}
          <span
            aria-hidden="true"
            data-paused={paused ? '' : undefined}
            style={{ '--toast-duration': `${String(DURATION[toast.tone])}ms` } as CSSProperties}
            className={`toast-timer absolute inset-x-0 bottom-0 h-0.5 ${timerStyle}`}
          />
          <span
            className={`grid size-7 shrink-0 place-items-center rounded-lg ring-1 ring-inset ${iconStyle}`}
          >
            <Icon className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="pt-0.5 font-display font-semibold text-white">{toast.title}</p>
            {toast.text && <p className="mt-0.5 text-neutral-300">{toast.text}</p>}
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Cerrar aviso"
            className="-mt-0.5 -mr-1 rounded-md p-1 text-neutral-400 hover:bg-neutral-800 hover:text-white"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </li>
  );
}

/**
 * Keeps the toasts and shows them in the bottom-right corner. The list is a popover so it
 * shows above an open modal too (both live in the browser's top layer; the last one shown
 * goes on top, so it is shown again on each new toast).
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const listRef = useRef<HTMLDivElement>(null);

  const remove = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const api = useMemo<ToastApi>(() => {
    const push = (tone: ToastTone) => (title: string, text?: string) => {
      lastId += 1;
      const id = lastId;
      // At most 4 at a time: the oldest go first.
      setToasts((current) => [...current.slice(-3), { id, tone, title, text }]);
    };
    return { success: push('success'), error: push('error'), info: push('info') };
  }, []);

  // Shown again for each new toast (back on top of any modal); hidden when there are none.
  const newest = toasts.at(-1)?.id;
  useEffect(() => {
    const list = listRef.current;
    if (!list || !('showPopover' in list)) return;
    if (list.matches(':popover-open')) list.hidePopover();
    if (newest !== undefined) list.showPopover();
  }, [newest]);
  const empty = toasts.length === 0;
  // What screen readers announce: the newest toast, from regions that are always in the page
  // (errors at once, the rest when the reader is free).
  const latest = toasts.at(-1);
  const announced = latest ? `${latest.title}. ${latest.text ?? ''}` : '';
  useEffect(() => {
    const list = listRef.current;
    if (empty && list?.matches(':popover-open')) list.hidePopover();
  }, [empty]);

  return (
    <ToastContext value={api}>
      {children}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {latest && latest.tone !== 'error' ? announced : ''}
      </div>
      <div className="sr-only" aria-live="assertive" aria-atomic="true">
        {latest?.tone === 'error' ? announced : ''}
      </div>
      <div
        ref={listRef}
        popover="manual"
        aria-label="Avisos"
        className="toast-list inset-auto right-4 bottom-2 m-0 w-[min(24rem,calc(100%-2rem))] overflow-visible border-0 bg-transparent p-0"
      >
        {/* Each toast keeps the space under it (pb-2), so a row folding away closes the gap too. */}
        <ol className="flex flex-col">
          {toasts.map((toast) => (
            <ToastItem key={toast.id} toast={toast} onClose={remove} />
          ))}
        </ol>
      </div>
    </ToastContext>
  );
}
