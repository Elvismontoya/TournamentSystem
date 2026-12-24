import { MailCheck, RefreshCw, Send, TriangleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { accountApi, authApi, type User } from '../../api/auth.ts';
import { ApiError } from '../../api/client.ts';
import { Modal } from '../../components/Modal.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { useAuth } from '../../features/auth/authContext.ts';

// «Crear torneo» from an account whose email isn't confirmed yet: logging in doesn't need it,
// creating a tournament does. It sends another link and checks again (the link may have been
// opened in another tab or device). Opening it asks the server again for the account: if it was
// confirmed meanwhile, the wizard opens instead.

export function ConfirmEmailModal({
  open,
  user,
  onClose,
  onConfirmed,
}: {
  open: boolean;
  user: User;
  onClose: () => void;
  /** The email turned out to be confirmed (with the account as it is now). */
  onConfirmed: (user: User) => void;
}) {
  const { updateUser } = useAuth();
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const send = () => {
    setSending(true);
    setError(null);
    accountApi.resendVerification(user.email).then(
      () => {
        setSending(false);
        setNotice(
          `Te enviamos un enlace nuevo a ${user.email}. Revisa también la carpeta de spam.`,
        );
      },
      (failure: unknown) => {
        setSending(false);
        setError(failure instanceof ApiError ? failure.message : 'No se pudo enviar el enlace.');
      },
    );
  };

  const check = async () => {
    setChecking(true);
    setError(null);
    try {
      const found = await authApi.me();
      updateUser(found);
      if (found.verified) onConfirmed(found);
      else setError('Tu correo aún no aparece confirmado: abre el enlace que te enviamos.');
    } catch {
      setError('No se pudo revisar tu cuenta. Inténtalo de nuevo.');
    } finally {
      setChecking(false);
    }
  };

  // Each time it opens: maybe the link was opened since the page loaded.
  useEffect(() => {
    if (!open) return;
    let active = true;
    authApi.me().then(
      (found) => {
        if (!active) return;
        updateUser(found);
        if (found.verified) onConfirmed(found);
      },
      () => {
        // Nothing to do: the notice stays.
      },
    );
    return () => {
      active = false;
    };
    // Only on opening: the callbacks change on every render of the layout.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const close = () => {
    setNotice(null);
    setError(null);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Confirma tu correo"
      description="Para crear torneos necesitamos confirmar que el correo de tu cuenta es tuyo."
    >
      <div className="flex items-start gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4 text-sm leading-relaxed text-neutral-300">
        <MailCheck className="mt-0.5 size-5 shrink-0 text-primary-300" aria-hidden="true" />
        <p>
          Al crear tu cuenta te enviamos un enlace a{' '}
          <span className="text-white">{user.email}</span>. Ábrelo y vuelve aquí. Si no te llegó,
          pide otro.
        </p>
      </div>

      {notice && (
        <p
          role="status"
          className="mt-4 flex items-start gap-2 rounded-xl border border-secondary-500/40 bg-secondary-500/10 px-4 py-3 text-sm text-secondary-100"
        >
          <Send className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {notice}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}

      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={close}>
          Cerrar
        </Button>
        <Button variant="outlined" onClick={send} disabled={sending}>
          <Send className="size-4" aria-hidden="true" />
          {sending ? 'Enviando…' : 'Enviarme otro enlace'}
        </Button>
        <Button onClick={() => void check()} disabled={checking}>
          <RefreshCw
            className={`size-4 ${checking ? 'animate-spin motion-reduce:animate-none' : ''}`}
            aria-hidden="true"
          />
          Ya lo confirmé
        </Button>
      </div>
    </Modal>
  );
}
