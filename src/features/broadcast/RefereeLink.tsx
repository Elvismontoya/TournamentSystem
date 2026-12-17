import { Copy, ExternalLink, RefreshCw, Share2, TabletSmartphone } from 'lucide-react';
import { useState } from 'react';
import { refereeUrl } from '../../api/broadcast.ts';
import { useToast } from '../../components/toast/toastContext.ts';
import { Button } from '../../components/ui/Button.tsx';

/**
 * The table's referee link, for the tablet or phone at the table: opened without logging in, it
 * only scores this table's match (and loads the next one of its queue). A new link if a tablet
 * is lost or the referee changes (the old one stops working).
 */
export function RefereeLink({
  table,
  code,
  onRenew,
}: {
  table: number;
  code: string;
  onRenew: () => Promise<boolean>;
}) {
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [renewing, setRenewing] = useState(false);
  const link = refereeUrl(code);
  const canShare = typeof navigator.share === 'function';

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-neutral-950/40 px-4 py-2.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <TabletSmartphone className="size-5 shrink-0 text-primary-300" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-sm text-neutral-300">
          Árbitro de la mesa {table}
          <span className="block text-xs text-neutral-500">
            Ábrelo en la tablet o el celular de la mesa. Sin iniciar sesión, lleva solo el marcador
            de esta mesa, y los sets que cierre quedan en el torneo.
          </span>
        </p>
        <div className="flex flex-wrap gap-1">
          {canShare ? (
            <Button
              variant="soft"
              className="px-3"
              onClick={() => {
                navigator
                  .share({ title: `Árbitro de la mesa ${String(table)}`, url: link })
                  .catch(() => undefined);
              }}
            >
              <Share2 className="size-4" aria-hidden="true" />
              Enviar enlace
            </Button>
          ) : (
            <Button
              variant="soft"
              className="px-3"
              onClick={() => {
                void navigator.clipboard.writeText(link).then(
                  () => {
                    toast.success(
                      'Enlace del árbitro copiado',
                      'Envíalo a la tablet o el celular de la mesa.',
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
          )}
          <a
            href={link}
            target="_blank"
            rel="noreferrer"
            title="Abrir el marcador del árbitro en otra pestaña"
            aria-label="Abrir el marcador del árbitro en otra pestaña"
            className="grid size-10 place-items-center rounded-full text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <ExternalLink className="size-4" aria-hidden="true" />
          </a>
          <button
            type="button"
            title="Cambiar el enlace del árbitro"
            aria-label="Cambiar el enlace del árbitro"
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
          <p className="min-w-0 flex-1 text-xs text-neutral-300">
            El enlace actual deja de funcionar en la tablet de la mesa: tendrás que enviarle el
            nuevo. Úsalo si se perdió la tablet o cambia el árbitro.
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
