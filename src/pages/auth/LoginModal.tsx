import { LogIn, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import type { User } from '../../api/auth.ts';
import { ApiError } from '../../api/client.ts';
import { Modal } from '../../components/Modal.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Field, Input } from '../../components/ui/form.tsx';
import { useAuth } from '../../features/auth/authContext.ts';

/**
 * Logs an organizer in with their email and password. There is no sign-up: the accounts are
 * created by the administrator. `reason` says why it opened (e.g. to create a tournament).
 */
export function LoginModal({
  open,
  reason,
  onClose,
  onLoggedIn,
}: {
  open: boolean;
  reason?: string;
  onClose: () => void;
  /** After a successful login, with the account (e.g. to greet and go on). */
  onLoggedIn?: (user: User) => void;
}) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setPassword('');
    setError(null);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Iniciar sesión"
      description={reason ?? 'Entra para crear y administrar tus torneos.'}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (sending) return;
          setSending(true);
          setError(null);
          login(email, password, remember).then(
            (user) => {
              setSending(false);
              setPassword('');
              onClose();
              onLoggedIn?.(user);
            },
            (failure: unknown) => {
              setSending(false);
              setError(
                failure instanceof ApiError ? failure.message : 'No se pudo iniciar sesión.',
              );
            },
          );
        }}
        className="space-y-5"
      >
        <Field id="login-email" label="Correo electrónico" required>
          <Input
            id="login-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="tu@correo.com"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
            }}
          />
        </Field>
        <Field id="login-password" label="Contraseña" required>
          <Input
            id="login-password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
            }}
          />
        </Field>

        <label className="flex items-center gap-2 text-sm text-neutral-400">
          <input
            type="checkbox"
            name="remember"
            checked={remember}
            onChange={(event) => {
              setRemember(event.target.checked);
            }}
            className="size-4 accent-primary-500"
          />
          Recordarme en este equipo
        </label>

        {error && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
          >
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}

        <Button type="submit" disabled={sending} className="w-full">
          <LogIn className="size-4" aria-hidden="true" />
          {sending ? 'Entrando…' : 'Iniciar sesión'}
        </Button>

        <p className="text-center text-sm text-neutral-500">
          ¿No tienes cuenta? Pídela al administrador de la plataforma.
        </p>
      </form>
    </Modal>
  );
}
