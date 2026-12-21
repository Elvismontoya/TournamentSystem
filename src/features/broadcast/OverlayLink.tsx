import { Copy, ExternalLink, Layers, Palette, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { overlayUrl } from '../../api/broadcast.ts';
import { useToast } from '../../components/toast/toastContext.ts';
import { Button } from '../../components/ui/Button.tsx';

/**
 * The table's overlay for OBS: its link to copy into a browser source, and a new code if the
 * link got out (the old one stops working: OBS needs the new one).
 */
export function OverlayLink({
  table,
  code,
  onRenew,
  onDesign,
}: {
  table: number;
  code: string;
  onRenew: () => Promise<boolean>;
  /** Opens «Diseño del overlay» (for every table). */
  onDesign: () => void;
}) {
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [renewing, setRenewing] = useState(false);
  const link = overlayUrl(code);

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-neutral-950/40 px-4 py-2.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Layers className="size-5 shrink-0 text-primary-300" aria-hidden="true" />
        <p className="min-w-0 flex-1 basis-60 text-sm text-neutral-300">
          Overlay de la mesa {table} para OBS
          <span className="block text-xs text-neutral-500">
            En OBS: Fuente → Navegador, pega el enlace, 1920 × 1080.
          </span>
        </p>
        <div className="flex flex-wrap gap-1 max-sm:w-full max-sm:pl-8">
          <Button
            variant="soft"
            className="px-3"
            onClick={() => {
              void navigator.clipboard.writeText(link).then(
                () => {
                  toast.success(
                    'Enlace del overlay copiado',
                    'Pégalo en una fuente de navegador de OBS.',
                  );
                },
                () => {
                  toast.error('No se pudo copiar', link);
                },
              );
            }}
          >
            <Copy className="size-4" aria-hidden="true" />
            Copiar enlace
          </Button>
          <button
            type="button"
            title="Diseño del overlay: posición, tamaño, colores y qué muestra"
            aria-label="Diseño del overlay"
            onClick={onDesign}
            className="grid size-10 place-items-center rounded-full text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <Palette className="size-4" aria-hidden="true" />
          </button>
          <a
            href={link}
            target="_blank"
            rel="noreferrer"
            title="Abrir el overlay en otra pestaña"
            aria-label="Abrir el overlay en otra pestaña"
            className="grid size-10 place-items-center rounded-full text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <ExternalLink className="size-4" aria-hidden="true" />
          </a>
          <button
            type="button"
            title="Cambiar el enlace del overlay"
            aria-label="Cambiar el enlace del overlay"
            onClick={() => {
              setConfirming((value) => !value);
            }}
            className="grid size-10 place-items-center rounded-full text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      {confirming && (
        <div className="flex animate-unfold flex-wrap items-center gap-2 border-t border-white/10 pt-2.5">
          <p className="min-w-0 flex-1 basis-60 text-xs text-neutral-300">
            El enlace actual deja de funcionar y tendrás que pegar el nuevo en OBS. Úsalo solo si se
            compartió por error.
          </p>
          <Button
            variant="danger-outlined"
            className="px-3"
            disabled={renewing}
            onClick={() => {
              setRenewing(true);
              void onRenew().then((renewed) => {
                setRenewing(false);
                if (renewed) setConfirming(false);
              });
            }}
          >
            Cambiar enlace
          </Button>
          <Button
            variant="ghost"
            className="px-3"
            onClick={() => {
              setConfirming(false);
            }}
          >
            Cancelar
          </Button>
        </div>
      )}
    </div>
  );
}
