import type * as QRCodeLib from 'qrcode';
import { Copy, Download, ExternalLink, Link2, Link2Off, QrCode, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ApiError } from '../../api/client.ts';
import { publicApi, publicUrl, type PublicLink } from '../../api/public.ts';
import { useToast } from '../../components/toast/toastContext.ts';
import { Button } from '../../components/ui/Button.tsx';
import { Loader } from '../../components/ui/Loader.tsx';

const messageOf = (error: unknown) =>
  error instanceof ApiError ? error.message : 'Ocurrió un error inesperado.';

/** The QR of a link as an image (PNG data URL), drawn here: nothing goes to another service. */
async function qrImage(link: string): Promise<string> {
  const module: typeof QRCodeLib & { default?: typeof QRCodeLib } = await import('qrcode');
  const { toDataURL } = module.default ?? module;
  return toDataURL(link, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 720,
    color: { dark: '#0b1f3a', light: '#ffffff' },
  });
}

/** What is being confirmed: a new link (the printed QR stops working) or none. */
type Confirming = 'renew' | 'remove' | null;

/**
 * The tournament's public page in «Compartir»: its link and QR, for players and spectators
 * (results, groups, brackets and the live scoreboards, without logging in). It can be changed
 * (the old link and any printed QR stop working) or taken away (the tournament stops being
 * public).
 */
export function PublicLinkSection({ slug, open }: { slug: string; open: boolean }) {
  const toast = useToast();
  const [link, setLink] = useState<PublicLink | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState<Confirming>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    publicApi.link(slug).then(
      (loaded) => {
        if (!active) return;
        setLink(loaded);
        setError(null);
      },
      (failure: unknown) => {
        if (active) setError(messageOf(failure));
      },
    );
    return () => {
      active = false;
    };
  }, [open, slug]);

  const url = link?.code ? publicUrl(link.code) : null;
  useEffect(() => {
    let active = true;
    if (url === null) return;
    qrImage(url).then(
      (image) => {
        if (active) setQr(image);
      },
      () => {
        if (active) setQr(null);
      },
    );
    return () => {
      active = false;
    };
  }, [url]);

  const run = (action: () => Promise<PublicLink>) => {
    setBusy(true);
    action().then(
      (next) => {
        setLink(next);
        setQr(null);
        setError(null);
        setBusy(false);
        setConfirming(null);
      },
      (failure: unknown) => {
        setError(messageOf(failure));
        setBusy(false);
      },
    );
  };

  return (
    <section aria-labelledby="share-public" className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-tertiary-500/15 text-tertiary-300 ring-1 ring-tertiary-400/40">
          <QrCode className="size-5" aria-hidden="true" />
        </span>
        <div>
          <h3 id="share-public" className="font-display text-base font-semibold text-white">
            Página pública
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-neutral-400">
            Para jugadores y público, sin iniciar sesión: resultados en vivo, grupos, llaves y las
            mesas que se transmiten. Imprime el QR y ponlo en la entrada o en cada mesa. Nunca
            muestra documentos ni datos de contacto.
          </p>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      )}
      {!link && !error && <Loader label="Cargando…" className="py-4" />}

      {link && url === null && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="flex-1 rounded-xl border border-dashed border-white/15 px-4 py-3 text-sm text-neutral-400">
            El torneo todavía no es público.
          </p>
          <Button
            disabled={busy}
            onClick={() => {
              run(() => publicApi.renewLink(slug));
            }}
          >
            <Link2 className="size-4" aria-hidden="true" />
            Crear enlace y QR
          </Button>
        </div>
      )}

      {url !== null && (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="grid size-40 shrink-0 place-items-center self-center overflow-hidden rounded-2xl bg-white p-1 sm:self-start">
            {qr ? (
              <img src={qr} alt="Código QR de la página pública del torneo" className="size-full" />
            ) : (
              <Loader label="Dibujando el QR…" />
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex gap-2">
              <input
                readOnly
                value={url}
                aria-label="Enlace de la página pública"
                onFocus={(event) => {
                  event.currentTarget.select();
                }}
                className="min-w-0 flex-1 rounded-xl border border-white/10 bg-neutral-950/60 px-3.5 py-2.5 font-mono text-xs text-neutral-200"
              />
              <Button
                onClick={() => {
                  void navigator.clipboard.writeText(url).then(
                    () => {
                      toast.success('Enlace copiado', 'Compártelo con jugadores y público.');
                    },
                    () => {
                      toast.error('No se pudo copiar', 'Selecciona el enlace y cópialo a mano.');
                    },
                  );
                }}
              >
                <Copy className="size-4" aria-hidden="true" />
                Copiar
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {qr && (
                <a
                  href={qr}
                  download="qr-torneo.png"
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/[0.12] px-4 text-sm font-medium text-neutral-100 transition-colors hover:bg-white/[0.06]"
                >
                  <Download className="size-4" aria-hidden="true" />
                  Descargar QR
                </a>
              )}
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-medium text-neutral-200 transition-colors hover:bg-white/[0.06]"
              >
                <ExternalLink className="size-4" aria-hidden="true" />
                Abrir página
              </a>
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  setConfirming((current) => (current === 'renew' ? null : 'renew'));
                }}
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                Cambiar enlace
              </Button>
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  setConfirming((current) => (current === 'remove' ? null : 'remove'));
                }}
              >
                <Link2Off className="size-4" aria-hidden="true" />
                Desactivar
              </Button>
            </div>
            {confirming && (
              <div className="flex animate-unfold flex-wrap items-center gap-2 rounded-xl border border-white/10 px-3 py-2.5">
                <p className="min-w-0 flex-1 text-xs text-neutral-300">
                  {confirming === 'renew'
                    ? 'El enlace actual y los QR ya impresos dejan de funcionar: tendrás que compartir el nuevo.'
                    : 'El enlace y los QR impresos dejan de funcionar: el torneo deja de ser público.'}
                </p>
                <Button
                  variant="danger-outlined"
                  className="px-3"
                  disabled={busy}
                  onClick={() => {
                    run(() =>
                      confirming === 'renew'
                        ? publicApi.renewLink(slug)
                        : publicApi.removeLink(slug),
                    );
                  }}
                >
                  {confirming === 'renew' ? 'Cambiar enlace' : 'Desactivar'}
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
        </div>
      )}
    </section>
  );
}
