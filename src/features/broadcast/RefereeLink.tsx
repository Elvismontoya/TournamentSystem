import {
  CalendarX,
  Copy,
  ExternalLink,
  Link2Off,
  RefreshCw,
  Share2,
  TabletSmartphone,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { refereeUrl } from '../../api/broadcast.ts';
import { useToast } from '../../components/toast/toastContext.ts';
import { Button } from '../../components/ui/Button.tsx';

/** What is being confirmed: a new link, taking it away, or a new link for every table. */
type Confirming = 'renew' | 'remove' | 'all' | null;

const CONFIRM_TEXT: Record<Exclude<Confirming, null>, string> = {
  renew:
    'El enlace actual deja de funcionar en la tablet de la mesa: tendrás que enviarle el nuevo. Úsalo si se perdió la tablet o cambia el árbitro.',
  remove:
    'El enlace deja de funcionar y la mesa queda sin árbitro por enlace hasta que crees uno nuevo.',
  all: 'Todas las mesas reciben un enlace nuevo y los anteriores dejan de funcionar: tendrás que enviar los nuevos a cada tablet. Útil al empezar cada día del torneo.',
};
const CONFIRM_LABEL: Record<Exclude<Confirming, null>, string> = {
  renew: 'Cambiar enlace',
  remove: 'Desactivar enlace',
  all: 'Renovar todos',
};

/** "2026-12-21" → "21 de diciembre de 2026". */
const longDate = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('es-CO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

/** A round icon button of the card. */
function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className="grid size-10 place-items-center rounded-full text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
    >
      {children}
    </button>
  );
}

/**
 * The table's referee link, for the tablet or phone at the table: opened without logging in, it
 * only scores this table's match (and loads the next one of its queue). It can be changed (a
 * tablet lost, a new referee), taken away, or changed for every table at once; it stops working
 * by itself at midnight of the tournament's last day.
 */
export function RefereeLink({
  table,
  code,
  closedAfter,
  onRenew,
  onRemove,
  onRenewAll,
}: {
  table: number;
  /** Null: taken away. */
  code: string | null;
  /** The tournament's last day, once over: the links no longer work. */
  closedAfter: string | null;
  onRenew: () => Promise<boolean>;
  onRemove: () => Promise<boolean>;
  onRenewAll: () => Promise<boolean>;
}) {
  const toast = useToast();
  const [confirming, setConfirming] = useState<Confirming>(null);
  const [working, setWorking] = useState(false);
  const canShare = typeof navigator.share === 'function';

  const run = (kind: Exclude<Confirming, null>) => {
    const action = { renew: onRenew, remove: onRemove, all: onRenewAll }[kind];
    setWorking(true);
    void action().then((done) => {
      setWorking(false);
      if (done) setConfirming(null);
    });
  };
  const toggle = (kind: Exclude<Confirming, null>) => {
    setConfirming((current) => (current === kind ? null : kind));
  };

  if (closedAfter !== null) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-white/10 bg-neutral-950/40 px-4 py-3">
        <CalendarX className="mt-0.5 size-5 shrink-0 text-neutral-400" aria-hidden="true" />
        <p className="text-sm text-neutral-300">
          Árbitro de la mesa {table}
          <span className="block text-xs text-neutral-500">
            El torneo terminó el {longDate(closedAfter)}: los enlaces de árbitro ya no funcionan. Si
            hay que corregir un resultado, hazlo desde el torneo.
          </span>
        </p>
      </div>
    );
  }

  const link = code === null ? null : refereeUrl(code);
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-neutral-950/40 px-4 py-2.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <TabletSmartphone className="size-5 shrink-0 text-primary-300" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-sm text-neutral-300">
          Árbitro de la mesa {table}
          <span className="block text-xs text-neutral-500">
            {link === null
              ? 'Enlace desactivado: nadie puede llevar el marcador de esta mesa desde una tablet hasta que crees uno nuevo.'
              : 'Ábrelo en la tablet o el celular de la mesa. Sin iniciar sesión, lleva solo el marcador de esta mesa, y los sets que cierre quedan en el torneo. Deja de funcionar al terminar el último día del torneo.'}
          </span>
        </p>
        <div className="flex flex-wrap gap-1">
          {link === null ? (
            <Button
              variant="soft"
              className="px-3"
              disabled={working}
              onClick={() => {
                run('renew');
              }}
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              Crear enlace nuevo
            </Button>
          ) : (
            <>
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
              <IconButton
                label="Cambiar el enlace del árbitro"
                onClick={() => {
                  toggle('renew');
                }}
              >
                <RefreshCw className="size-4" aria-hidden="true" />
              </IconButton>
              <IconButton
                label="Desactivar el enlace del árbitro"
                onClick={() => {
                  toggle('remove');
                }}
              >
                <Link2Off className="size-4" aria-hidden="true" />
              </IconButton>
            </>
          )}
        </div>
      </div>
      {confirming === null ? (
        <button
          type="button"
          onClick={() => {
            toggle('all');
          }}
          className="self-start text-xs font-medium text-primary-300 hover:underline"
        >
          Renovar los enlaces de árbitro de todas las mesas
        </button>
      ) : (
        <div className="flex animate-unfold flex-wrap items-center gap-2 border-t border-white/10 pt-2.5">
          <p className="min-w-0 flex-1 text-xs text-neutral-300">{CONFIRM_TEXT[confirming]}</p>
          <Button
            variant="danger-outlined"
            className="px-3"
            disabled={working}
            onClick={() => {
              run(confirming);
            }}
          >
            {CONFIRM_LABEL[confirming]}
          </Button>
          <Button
            variant="ghost"
            className="px-3"
            onClick={() => {
              setConfirming(null);
            }}
          >
            Cancelar
          </Button>
        </div>
      )}
    </div>
  );
}
