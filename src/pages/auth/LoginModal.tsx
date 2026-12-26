import { LogIn, MailCheck, TriangleAlert, UserPlus } from 'lucide-react';
import { useState, type SyntheticEvent } from 'react';
import { accountApi, SUSPENDED, type User } from '../../api/auth.ts';
import { ApiError } from '../../api/client.ts';
import { Modal } from '../../components/Modal.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Field, Input } from '../../components/ui/form.tsx';
import { isPending, LEGAL_OWNER } from '../../constants/legal.ts';
import { useAuth } from '../../features/auth/authContext.ts';

type Mode = 'login' | 'register' | 'recover';

const TITLES: Record<Mode, string> = {
  login: 'Iniciar sesión',
  register: 'Crear cuenta',
  recover: 'Recuperar contraseña',
};

const linkClass =
  'font-medium text-primary-300 underline-offset-4 hover:text-primary-200 hover:underline';

/**
 * Logs an account in, creates one (logged in at once; a link to confirm the email is sent, needed
 * later to create tournaments) or sends a link to choose a new password, all in the same window.
 * `reason` says why it opened (e.g. to create a tournament).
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
  /** After a successful login, with the account (e.g. to greet and go on); `created` on signing up. */
  onLoggedIn?: (user: User, created: boolean) => void;
}) {
  const { login, adopt } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // Signing up: the password typed twice, so a typo doesn't lock the account out.
  const [repeated, setRepeated] = useState('');
  const mismatch = mode === 'register' && repeated !== '' && repeated !== password;
  const [remember, setRemember] = useState(true);
  // Signing up: the terms and the privacy policy accepted, by the person (never ticked before).
  const [accepted, setAccepted] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The account is suspended: the error says until when and why; how to ask is added.
  const [suspended, setSuspended] = useState(false);
  // What the server answered after sending an email ("Te enviamos un enlace…").
  const [notice, setNotice] = useState<string | null>(null);

  const switchTo = (next: Mode) => {
    setMode(next);
    setError(null);
    setNotice(null);
    setSuspended(false);
    setPassword('');
    setRepeated('');
  };

  const close = () => {
    switchTo('login');
    onClose();
  };

  const fail = (failure: unknown, fallback: string) => {
    setSending(false);
    setSuspended(failure instanceof ApiError && failure.code === SUSPENDED);
    setError(failure instanceof ApiError ? failure.message : fallback);
  };

  const sent = (message: string) => {
    setSending(false);
    setError(null);
    setNotice(message);
    setPassword('');
    setRepeated('');
  };

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (sending || mismatch) return;
    setSending(true);
    setError(null);
    setNotice(null);
    if (mode === 'login') {
      login(email, password, remember).then(
        (user) => {
          setSending(false);
          setPassword('');
          onClose();
          onLoggedIn?.(user, false);
        },
        (failure: unknown) => {
          fail(failure, 'No se pudo iniciar sesión.');
        },
      );
    } else if (mode === 'register') {
      accountApi.register(name, email, password, accepted).then(
        (session) => {
          // Logged in at once (a session of this visit only, as after confirming the email).
          adopt(session);
          setSending(false);
          switchTo('login');
          setName('');
          setAccepted(false);
          onClose();
          onLoggedIn?.(session.user, true);
        },
        (failure: unknown) => {
          fail(failure, 'No se pudo crear la cuenta.');
        },
      );
    } else {
      accountApi.requestPasswordReset(email).then(
        ({ message }) => {
          sent(message);
        },
        (failure: unknown) => {
          fail(failure, 'No se pudo enviar el enlace.');
        },
      );
    }
  };

  const description =
    mode === 'login'
      ? (reason ?? 'Entra para crear y administrar tus torneos.')
      : mode === 'register'
        ? 'Crea tu cuenta y entra de una vez. Te enviaremos un enlace para confirmar tu correo: lo necesitas para crear torneos.'
        : 'Escribe el correo de tu cuenta y te enviaremos un enlace para elegir una contraseña nueva.';

  return (
    <Modal open={open} onClose={close} title={TITLES[mode]} description={description}>
      <form onSubmit={submit} className="space-y-5">
        {mode === 'register' && (
          <Field id="login-name" label="Nombre" required>
            <Input
              id="login-name"
              name="name"
              required
              autoComplete="name"
              placeholder="Tu nombre o el de tu club"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
              }}
            />
          </Field>
        )}
        <Field id="login-email" label="Correo electrónico" required>
          <Input
            id="login-email"
            name="email"
            type="email"
            spellCheck={false}
            required
            autoComplete="email"
            placeholder="tu@correo.com"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
            }}
          />
        </Field>
        {mode !== 'recover' && (
          <Field
            id="login-password"
            label="Contraseña"
            required
            hint={mode === 'register' ? 'De 8 caracteres o más.' : undefined}
          >
            <Input
              id="login-password"
              name="password"
              type="password"
              required
              minLength={mode === 'register' ? 8 : undefined}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              placeholder="••••••••"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
              }}
            />
          </Field>
        )}

        {mode === 'register' && (
          <Field
            id="login-repeat"
            label="Repite la contraseña"
            required
            error={mismatch ? 'No coincide con la contraseña.' : undefined}
          >
            <Input
              id="login-repeat"
              name="repeat"
              type="password"
              required
              autoComplete="new-password"
              placeholder="••••••••"
              value={repeated}
              onChange={(event) => {
                setRepeated(event.target.value);
              }}
            />
          </Field>
        )}

        {mode === 'register' && (
          <div className="flex items-start gap-3 text-sm leading-relaxed text-neutral-300">
            <input
              id="login-terms"
              type="checkbox"
              name="acceptTerms"
              required
              checked={accepted}
              onChange={(event) => {
                setAccepted(event.target.checked);
              }}
              aria-describedby="login-terms-note"
              className="mt-1 size-4 shrink-0 accent-primary-500"
            />
            <div>
              <label htmlFor="login-terms">
                Acepto los Términos y condiciones y autorizo el tratamiento de mis datos según la
                Política de privacidad.
              </label>{' '}
              <span id="login-terms-note">
                Léelos aquí:{' '}
                <a href="/terminos" target="_blank" rel="noreferrer" className={linkClass}>
                  Términos
                </a>{' '}
                y{' '}
                <a href="/privacidad" target="_blank" rel="noreferrer" className={linkClass}>
                  Privacidad
                </a>
                <span className="sr-only"> (se abren en una pestaña nueva)</span>.
              </span>
            </div>
          </div>
        )}

        {mode === 'login' && (
          <div className="flex flex-wrap items-center justify-between gap-3">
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
            <button
              type="button"
              onClick={() => {
                switchTo('recover');
              }}
              className={`text-sm ${linkClass}`}
            >
              ¿Olvidaste tu contraseña?
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
          >
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div className="flex flex-col gap-1.5">
              {error}
              {suspended && !isPending(LEGAL_OWNER.email) && (
                <span>
                  Si crees que es un error, escríbenos a{' '}
                  <a href={`mailto:${LEGAL_OWNER.email}`} className={linkClass}>
                    {LEGAL_OWNER.email}
                  </a>
                  .
                </span>
              )}
            </div>
          </div>
        )}
        {notice && (
          <p
            role="status"
            className="flex items-start gap-2 rounded-xl border border-secondary-500/40 bg-secondary-500/10 px-4 py-3 text-sm text-secondary-100"
          >
            <MailCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {notice}
          </p>
        )}

        <Button type="submit" disabled={sending || mismatch} className="w-full">
          {mode === 'register' ? (
            <UserPlus className="size-4" aria-hidden="true" />
          ) : mode === 'login' ? (
            <LogIn className="size-4" aria-hidden="true" />
          ) : (
            <MailCheck className="size-4" aria-hidden="true" />
          )}
          {sending
            ? 'Enviando…'
            : mode === 'login'
              ? 'Iniciar sesión'
              : mode === 'register'
                ? 'Crear cuenta'
                : 'Enviarme el enlace'}
        </Button>

        <p className="text-center text-sm text-neutral-500">
          {mode === 'login' ? (
            <>
              ¿No tienes cuenta?{' '}
              <button
                type="button"
                onClick={() => {
                  switchTo('register');
                }}
                className={linkClass}
              >
                Crear cuenta
              </button>
            </>
          ) : (
            <>
              {mode === 'register' ? '¿Ya tienes cuenta? ' : ''}
              <button
                type="button"
                onClick={() => {
                  switchTo('login');
                }}
                className={linkClass}
              >
                {mode === 'register' ? 'Iniciar sesión' : 'Volver a iniciar sesión'}
              </button>
            </>
          )}
        </p>
      </form>
    </Modal>
  );
}
