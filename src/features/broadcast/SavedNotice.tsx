import { CircleCheck, TriangleAlert, X } from 'lucide-react';
import { useEffect } from 'react';
import type { SavedResult } from '../../api/broadcast.ts';

/** How long «Resultado guardado en el torneo» stays (a refusal stays until closed). */
const OK_MS = 4000;

/**
 * Whether the scoreboard's result went to the tournament's match (its group or bracket): a
 * short confirmation, or why it couldn't (the scoreboard goes on anyway).
 */
export function SavedNotice({ saved, onClose }: { saved: SavedResult; onClose: () => void }) {
  useEffect(() => {
    if (!saved.ok) return;
    const timer = setTimeout(onClose, OK_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [saved, onClose]);
  const Icon = saved.ok ? CircleCheck : TriangleAlert;
  return (
    <p
      role={saved.ok ? 'status' : 'alert'}
      className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${
        saved.ok
          ? 'border-secondary-500/40 bg-secondary-500/10 text-secondary-200'
          : 'border-tertiary-500/40 bg-tertiary-500/10 text-tertiary-200'
      }`}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span className="flex-1">{saved.message}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar aviso"
        className="rounded p-0.5 opacity-80 hover:bg-white/10 hover:opacity-100"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </p>
  );
}
