import { Copy, Link2, Link2Off, QrCode, RadioTower, RefreshCw, UserMinus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ApiError } from '../../api/client.ts';
import { broadcastApi, inviteUrl, type BroadcastAccess } from '../../api/broadcast.ts';
import { Modal } from '../../components/Modal.tsx';
import { useToast } from '../../components/toast/toastContext.ts';
import { Button } from '../../components/ui/Button.tsx';
import { ButtonLink } from '../../components/ui/ButtonLink.tsx';
import { Loader } from '../../components/ui/Loader.tsx';

const joinedOn = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short' });

const messageOf = (error: unknown) =>
  error instanceof ApiError ? error.message : 'Ocurrió un error inesperado.';

/**
 * The organizer's «Compartir»: the broadcast link (for the people who run the live scoreboards,
 * each with their own account) and who joined by it. The public link with a QR comes later.
 */
export function ShareModal({
  slug,
  open,
  onClose,
}: {
  slug: string;
  open: boolean;
  onClose: () => void;
}) {
  const toast = useToast();
  const [access, setAccess] = useState<BroadcastAccess | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    broadcastApi.access(slug).then(
      (loaded) => {
        if (!active) return;
        setAccess(loaded);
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

  const run = (action: () => Promise<BroadcastAccess>) => {
    setBusy(true);
    action().then(
      (next) => {
        setAccess(next);
        setError(null);
        setBusy(false);
      },
      (failure: unknown) => {
        setError(messageOf(failure));
        setBusy(false);
      },
    );
  };

  const link = access?.code ? inviteUrl(access.code) : null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Compartir"
      description="Cada enlace da un acceso distinto al torneo."
    >
      <section aria-labelledby="share-broadcast" className="flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-500/20 text-primary-200 ring-1 ring-primary-400/40">
            <RadioTower className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h3 id="share-broadcast" className="font-display text-base font-semibold text-white">
              Transmisión
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-neutral-400">
              Quien abra este enlace con su cuenta podrá llevar los marcadores en vivo de las mesas.
              Lo que anote en los partidos de la programación se guarda como resultado en el torneo;
              no puede cambiar inscripciones, sorteos ni la configuración.
            </p>
          </div>
        </div>

        {error && (
          <p role="alert" className="text-sm text-red-300">
            {error}
          </p>
        )}
        {!access && !error && <Loader label="Cargando…" className="py-4" />}

        {access && (
          <>
            {link ? (
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  readOnly
                  value={link}
                  aria-label="Enlace de transmisión"
                  onFocus={(event) => {
                    event.currentTarget.select();
                  }}
                  className="min-w-0 flex-1 rounded-xl border border-white/10 bg-neutral-950/60 px-3.5 py-2.5 font-mono text-xs text-neutral-200"
                />
                <Button
                  onClick={() => {
                    void navigator.clipboard.writeText(link).then(
                      () => {
                        toast.success(
                          'Enlace copiado',
                          'Compártelo con quien lleve la transmisión.',
                        );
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
            ) : (
              <p className="rounded-xl border border-dashed border-white/15 px-4 py-3 text-sm text-neutral-400">
                No hay enlace activo: nadie nuevo puede unirse a la transmisión.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {link ? (
                <>
                  <Button
                    variant="outlined"
                    disabled={busy}
                    title="El enlace anterior deja de funcionar; quienes ya se unieron siguen"
                    onClick={() => {
                      run(() => broadcastApi.renewInvite(slug));
                    }}
                  >
                    <RefreshCw className="size-4" aria-hidden="true" />
                    Cambiar enlace
                  </Button>
                  <Button
                    variant="danger-outlined"
                    disabled={busy}
                    title="Nadie nuevo puede unirse; quienes ya se unieron siguen"
                    onClick={() => {
                      run(() => broadcastApi.removeInvite(slug));
                    }}
                  >
                    <Link2Off className="size-4" aria-hidden="true" />
                    Desactivar enlace
                  </Button>
                </>
              ) : (
                <Button
                  disabled={busy}
                  onClick={() => {
                    run(() => broadcastApi.renewInvite(slug));
                  }}
                >
                  <Link2 className="size-4" aria-hidden="true" />
                  Crear enlace
                </Button>
              )}
              <ButtonLink
                to={`/transmision/${encodeURIComponent(slug)}`}
                variant="ghost"
                onClick={onClose}
              >
                <RadioTower className="size-4" aria-hidden="true" />
                Abrir marcadores
              </ButtonLink>
            </div>

            <div>
              <h4 className="font-display text-sm font-medium text-neutral-300">
                Cuentas en la transmisión
              </h4>
              {access.broadcasters.length === 0 ? (
                <p className="mt-2 text-sm text-neutral-500">Todavía nadie se ha unido.</p>
              ) : (
                <ul className="mt-2 divide-y divide-white/5 rounded-2xl border border-white/10">
                  {access.broadcasters.map((broadcaster) => (
                    <li key={broadcaster.id} className="flex items-center gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-neutral-100">{broadcaster.name}</p>
                        <p className="truncate text-xs text-neutral-500">
                          {broadcaster.email} · desde el{' '}
                          {joinedOn.format(new Date(broadcaster.since))}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        aria-label={`Quitar a ${broadcaster.name} de la transmisión`}
                        title="Quitar de la transmisión"
                        onClick={() => {
                          run(() => broadcastApi.removeBroadcaster(slug, broadcaster.id));
                        }}
                        className="grid size-9 shrink-0 place-items-center rounded-full text-neutral-500 transition-colors hover:bg-red-500/10 hover:text-red-300 disabled:opacity-50"
                      >
                        <UserMinus className="size-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </section>

      <section
        aria-labelledby="share-public"
        className="mt-6 flex items-start gap-3 border-t border-white/10 pt-6 opacity-60"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/5 text-neutral-400 ring-1 ring-white/10">
          <QrCode className="size-5" aria-hidden="true" />
        </span>
        <div>
          <h3 id="share-public" className="font-display text-base font-semibold text-neutral-200">
            Público con QR{' '}
            <span className="ml-1 text-xs font-normal text-neutral-500">Próximamente</span>
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-neutral-400">
            Para jugadores y público: transmisiones, resultados en vivo, grupos y llaves.
          </p>
        </div>
      </section>
    </Modal>
  );
}
