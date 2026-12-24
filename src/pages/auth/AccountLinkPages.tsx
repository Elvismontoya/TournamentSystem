import { KeyRound, MailCheck, TriangleAlert } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { accountApi } from '../../api/auth.ts';
import { ApiError } from '../../api/client.ts';
import { useToast } from '../../components/toast/toastContext.ts';
import { Button } from '../../components/ui/Button.tsx';
import { buttonClass } from '../../components/ui/buttonStyles.ts';
import { Card } from '../../components/ui/Card.tsx';
import { Field, Input } from '../../components/ui/form.tsx';
import { Loader } from '../../components/ui/Loader.tsx';
import { useAuth } from '../../features/auth/authContext.ts';
import type { AppLayoutContext } from '../../layouts/AppLayout.tsx';

// The pages the emails' links open: /verificar?token=… confirms the account's email (and logs
// it in), /restablecer?token=… chooses a new password.

function Frame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="page-container flex justify-center py-16 sm:py-24">
      <Card className="flex w-full max-w-md flex-col gap-5 p-6 sm:p-8">
        <h1 className="title-section">{title}</h1>
        {children}
      </Card>
    </div>
  );
}

function Problem({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
    >
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      {children}
    </p>
  );
}

const failureText = (failure: unknown, fallback: string) =>
  failure instanceof ApiError ? failure.message : fallback;

/**
 * The link's code, kept by the page, and taken out of the address at once: it doesn't stay in
 * the history, in a shared screenshot or in the referrer of a link opened from here.
 */
function useLinkToken(): string {
  const [search, setSearch] = useSearchParams();
  const [token] = useState(() => search.get('token') ?? '');
  useEffect(() => {
    if (search.has('token')) setSearch({}, { replace: true });
  }, [search, setSearch]);
  return token;
}

/**
 * /verificar?token=…: confirms the email (needed to create tournaments), logs in and goes to
 * «Mis torneos».
 */
export function VerifyEmailPage() {
  const token = useLinkToken();
  const { adopt } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(
    token ? null : 'Al enlace le falta su código: ábrelo tal como llegó al correo.',
  );
  // Once, even if the page renders twice (a link works only once).
  const sent = useRef(false);

  useEffect(() => {
    if (!token || sent.current) return;
    sent.current = true;
    accountApi.verify(token).then(
      (session) => {
        adopt(session);
        toast.success(
          'Correo confirmado',
          session.user.role === 'visor'
            ? `Listo, ${session.user.name}. Con una suscripción activa podrás crear torneos.`
            : `Listo, ${session.user.name}. Ya puedes crear tus torneos.`,
        );
        void navigate('/mis-torneos', { replace: true });
      },
      (failure: unknown) => {
        setError(failureText(failure, 'No se pudo confirmar el correo.'));
      },
    );
  }, [token, adopt, toast, navigate]);

  return (
    <Frame title="Confirmar correo">
      {error ? (
        <>
          <Problem>{error}</Problem>
          <Link to="/" className={buttonClass('outlined', 'self-start')}>
            Volver al inicio
          </Link>
        </>
      ) : (
        <Loader label="Confirmando tu correo…" className="py-6" />
      )}
    </Frame>
  );
}

/** /restablecer?token=…: the new password (twice), then to log in with it. */
export function ResetPasswordPage() {
  const token = useLinkToken();
  const { openLogin } = useOutletContext<AppLayoutContext>();
  const [password, setPassword] = useState('');
  const [repeated, setRepeated] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const mismatch = repeated !== '' && repeated !== password;

  if (!token) {
    return (
      <Frame title="Contraseña nueva">
        <Problem>Al enlace le falta su código: ábrelo tal como llegó al correo.</Problem>
      </Frame>
    );
  }

  return (
    <Frame title="Contraseña nueva">
      {done ? (
        <>
          <p
            role="status"
            className="flex items-start gap-2 rounded-xl border border-secondary-500/40 bg-secondary-500/10 px-4 py-3 text-sm text-secondary-100"
          >
            <MailCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {done}
          </p>
          <Button className="self-start" onClick={openLogin}>
            Iniciar sesión
          </Button>
        </>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (sending || mismatch) return;
            setSending(true);
            setError(null);
            accountApi.resetPassword(token, password).then(
              ({ message }) => {
                setSending(false);
                setDone(message);
              },
              (failure: unknown) => {
                setSending(false);
                setError(failureText(failure, 'No se pudo cambiar la contraseña.'));
              },
            );
          }}
          className="space-y-5"
        >
          <p className="text-sm text-neutral-400">
            Elige tu contraseña nueva. Al guardarla, se cerrará la sesión en todos tus equipos.
          </p>
          <Field
            id="reset-password"
            label="Contraseña nueva"
            required
            hint="De 8 caracteres o más."
          >
            <Input
              id="reset-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
              }}
            />
          </Field>
          <Field
            id="reset-repeat"
            label="Repite la contraseña"
            required
            error={mismatch ? 'No coincide con la anterior.' : undefined}
          >
            <Input
              id="reset-repeat"
              type="password"
              required
              autoComplete="new-password"
              value={repeated}
              onChange={(event) => {
                setRepeated(event.target.value);
              }}
            />
          </Field>
          {error && <Problem>{error}</Problem>}
          <Button type="submit" disabled={sending || mismatch} className="w-full">
            <KeyRound className="size-4" aria-hidden="true" />
            {sending ? 'Guardando…' : 'Guardar contraseña'}
          </Button>
        </form>
      )}
    </Frame>
  );
}
