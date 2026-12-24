import {
  BadgeCheck,
  CheckCircle2,
  KeyRound,
  LogIn,
  LogOut,
  MailWarning,
  MonitorSmartphone,
  Save,
  Send,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  accountApi,
  profileApi,
  type Profile,
  type ProfileSummary,
  type User,
} from '../../api/auth.ts';
import { ApiError } from '../../api/client.ts';
import { useToast } from '../../components/toast/toastContext.ts';
import { Button } from '../../components/ui/Button.tsx';
import { Card } from '../../components/ui/Card.tsx';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import { Field, Input } from '../../components/ui/form.tsx';
import { Loader } from '../../components/ui/Loader.tsx';
import { Skeleton, SkeletonArea } from '../../components/ui/Skeleton.tsx';
import { PhotoBanner } from '../../components/ui/PhotoBanner.tsx';
import { photo } from '../../components/ui/photos.ts';
import { useAuth } from '../../features/auth/authContext.ts';
import { initials } from '../../features/auth/initials.ts';
import { PLAN_LABEL, ROLE_LABEL, subscriptionEnd } from '../../features/auth/roles.ts';
import { Badge } from '../../components/ui/Badge.tsx';
import { useFormProblem } from '../../features/tournament/useFormProblem.ts';
import type { AppLayoutContext } from '../../layouts/AppLayout.tsx';
import { ContactEmail } from '../legal/LegalDocument.tsx';

// Mi perfil: the logged-in organizer's own account. A summary of its tournaments, its name, its
// password (the current one is asked; the other devices are logged out) and its open sessions.

const failureText = (failure: unknown, fallback: string) =>
  failure instanceof ApiError ? failure.message : fallback;

/** A field in trouble: red and shaking (form.tsx), described by its message. */
const invalid = (wrong: boolean, id: string) =>
  wrong ? { 'aria-invalid': true as const, 'aria-describedby': `${id}-error` } : {};

/** "1 torneo" / "3 torneos". */
const plural = (count: number, one: string, many: string) =>
  `${String(count)} ${count === 1 ? one : many}`;

/** A problem under a form. */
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

/** A card's title and what it is for. */
function CardTitle({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <h2 className="title-card">{title}</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-neutral-400">{text}</p>
    </div>
  );
}

/** The account's activity: tournaments, finished ones, players and matches played. */
function Summary({ summary }: { summary: ProfileSummary }) {
  const stats = [
    { value: summary.tournaments, label: summary.tournaments === 1 ? 'torneo' : 'torneos' },
    {
      value: summary.finished,
      label: summary.finished === 1 ? 'finalizado' : 'finalizados',
    },
    {
      value: summary.players,
      label: summary.players === 1 ? 'jugador inscrito' : 'jugadores inscritos',
    },
    {
      value: summary.matches,
      label: summary.matches === 1 ? 'partido jugado' : 'partidos jugados',
    },
  ];
  return (
    <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {stats.map((stat) => (
        <li key={stat.label} className="surface rounded-3xl border px-5 py-4">
          <p className="font-display text-3xl leading-none font-semibold tracking-[-0.03em] text-white tabular-nums">
            {stat.value.toLocaleString('es')}
          </p>
          <p className="mt-2 text-xs text-neutral-400">{stat.label}</p>
        </li>
      ))}
    </ul>
  );
}

/** The account's name (the email can't change for now). */
function AccountCard({ profile }: { profile: Profile }) {
  const { updateUser } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(profile.user.name);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const changed = name.trim().replace(/\s+/g, ' ') !== profile.user.name;
  // A name too short: the field turns red, shakes and says it (useFormProblem).
  const formRef = useRef<HTMLFormElement>(null);
  const { problem, show, clear } = useFormProblem<{ field: 'name'; message: string }>(formRef);

  return (
    <Card className="flex flex-col gap-5">
      <CardTitle title="Datos de la cuenta" text="Tu nombre aparece en el menú de la cuenta." />
      <form
        ref={formRef}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (saving || !changed) return;
          if (name.trim().length < 2) {
            show({ field: 'name', message: 'Escribe tu nombre (de 2 a 80 caracteres).' });
            return;
          }
          setSaving(true);
          setError(null);
          profileApi.rename(name).then(
            (user) => {
              setSaving(false);
              setName(user.name);
              updateUser(user);
              toast.success('Nombre guardado', `Ahora te llamas «${user.name}».`);
            },
            (failure: unknown) => {
              setSaving(false);
              setError(failureText(failure, 'No se pudo guardar el nombre.'));
            },
          );
        }}
        className="space-y-5"
      >
        <Field
          id="profile-name"
          label="Nombre"
          required
          hint="De 2 a 80 caracteres."
          error={problem?.message}
        >
          <Input
            id="profile-name"
            required
            minLength={2}
            maxLength={80}
            autoComplete="name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              clear();
            }}
            {...invalid(problem !== null, 'profile-name')}
          />
        </Field>
        <Field
          id="profile-email"
          label="Correo"
          hint="Con él inicias sesión. Por ahora no se puede cambiar."
        >
          <Input id="profile-email" type="email" value={profile.user.email} readOnly disabled />
        </Field>
        {error && <Problem>{error}</Problem>}
        <Button type="submit" disabled={saving || !changed}>
          <Save className="size-4" aria-hidden="true" />
          {saving ? 'Guardando…' : 'Guardar nombre'}
        </Button>
      </form>
    </Card>
  );
}

/** A new password: the current one first; the other devices are logged out. */
function PasswordCard({ onChanged }: { onChanged: () => void }) {
  const toast = useToast();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [repeated, setRepeated] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mismatch = repeated !== '' && repeated !== password;
  // A field missing or wrong: it turns red, shakes and says it (useFormProblem).
  const formRef = useRef<HTMLFormElement>(null);
  const { problem, show, clear } = useFormProblem<{
    field: 'current' | 'password' | 'repeat';
    message: string;
  }>(formRef);
  const errorOf = (field: 'current' | 'password' | 'repeat') =>
    problem?.field === field ? problem.message : undefined;

  return (
    <Card className="flex flex-col gap-5">
      <CardTitle
        title="Contraseña"
        text="Al cambiarla se cierra la sesión en tus otros dispositivos; en este sigues dentro."
      />
      <form
        ref={formRef}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (saving) return;
          if (current === '') {
            show({ field: 'current', message: 'Escribe tu contraseña actual.' });
            return;
          }
          if (password.length < 8) {
            show({ field: 'password', message: 'La nueva debe tener 8 caracteres o más.' });
            return;
          }
          if (repeated !== password) {
            show({ field: 'repeat', message: 'No coincide con la nueva.' });
            return;
          }
          setSaving(true);
          setError(null);
          profileApi.changePassword(current, password).then(
            ({ closed }) => {
              setSaving(false);
              setCurrent('');
              setPassword('');
              setRepeated('');
              toast.success(
                'Contraseña cambiada',
                closed > 0
                  ? `Se cerró la sesión en ${plural(closed, 'otro dispositivo', 'otros dispositivos')}.`
                  : 'Úsala la próxima vez que inicies sesión.',
              );
              onChanged();
            },
            (failure: unknown) => {
              setSaving(false);
              setError(failureText(failure, 'No se pudo cambiar la contraseña.'));
            },
          );
        }}
        className="space-y-5"
      >
        <Field id="profile-current" label="Contraseña actual" required error={errorOf('current')}>
          <Input
            id="profile-current"
            type="password"
            required
            autoComplete="current-password"
            value={current}
            onChange={(event) => {
              setCurrent(event.target.value);
              clear();
            }}
            {...invalid(errorOf('current') !== undefined, 'profile-current')}
          />
        </Field>
        <Field
          id="profile-password"
          label="Contraseña nueva"
          required
          hint="De 8 caracteres o más."
          error={errorOf('password')}
        >
          <Input
            id="profile-password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              clear();
            }}
            {...invalid(errorOf('password') !== undefined, 'profile-password')}
          />
        </Field>
        <Field
          id="profile-repeat"
          label="Repite la contraseña nueva"
          required
          // While typing it only says it (no shake on every key); on saving it's marked too.
          error={errorOf('repeat') ?? (mismatch ? 'No coincide con la nueva.' : undefined)}
        >
          <Input
            id="profile-repeat"
            type="password"
            required
            autoComplete="new-password"
            value={repeated}
            onChange={(event) => {
              setRepeated(event.target.value);
              clear();
            }}
            {...invalid(errorOf('repeat') !== undefined, 'profile-repeat')}
          />
        </Field>
        {error && <Problem>{error}</Problem>}
        <Button type="submit" disabled={saving}>
          <KeyRound className="size-4" aria-hidden="true" />
          {saving ? 'Guardando…' : 'Cambiar contraseña'}
        </Button>
      </form>
    </Card>
  );
}

/** The sessions open, and a way out of the other devices. */
function SessionsCard({ sessions, onClosed }: { sessions: number; onClosed: () => void }) {
  const toast = useToast();
  const [closing, setClosing] = useState(false);
  const others = Math.max(0, sessions - 1);

  return (
    <Card className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-500/15 text-primary-200">
          <MonitorSmartphone className="size-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="font-display text-base font-semibold text-white">Sesiones abiertas</h2>
          <p className="mt-1 text-sm text-neutral-400">
            {others === 0
              ? 'Solo tienes la sesión de este dispositivo.'
              : `Este dispositivo y ${plural(others, 'otro', 'otros')}. Si no los reconoces, ciérralos y cambia tu contraseña.`}
          </p>
        </div>
      </div>
      <Button
        variant="outlined"
        disabled={closing || others === 0}
        onClick={() => {
          setClosing(true);
          profileApi.logoutOthers().then(
            ({ closed }) => {
              setClosing(false);
              toast.success(
                'Sesiones cerradas',
                `Se cerró la sesión en ${plural(closed, 'otro dispositivo', 'otros dispositivos')}.`,
              );
              onClosed();
            },
            (failure: unknown) => {
              setClosing(false);
              toast.error(
                'No se pudieron cerrar',
                failureText(failure, 'Inténtalo de nuevo en un momento.'),
              );
            },
          );
        }}
      >
        <LogOut className="size-4" aria-hidden="true" />
        {closing ? 'Cerrando…' : 'Cerrar sesión en los otros dispositivos'}
      </Button>
    </Card>
  );
}

/** The account's role and subscription: its plan and until when, or how to get one. */
function SubscriptionCard({ account, onSubscribe }: { account: User; onSubscribe: () => void }) {
  const { role, subscription } = account;
  let text: string;
  if (role === 'superusuario') {
    text = 'Administras la plataforma: creas torneos y activas las suscripciones de las cuentas.';
  } else if (subscription) {
    text = `Plan ${PLAN_LABEL[subscription.plan].toLowerCase()}. ${subscriptionEnd(subscription)}. Puedes crear y administrar tus torneos.`;
  } else {
    text =
      'No tienes una suscripción activa: ves resultados y llevas las transmisiones que te compartan. Tus torneos, si los tienes, quedan en solo lectura.';
  }
  return (
    <Card className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-500/15 text-primary-200">
          <BadgeCheck className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-base font-semibold text-white">Suscripción</h2>
            <Badge tone={role === 'visor' ? 'neutral' : 'primary'}>{ROLE_LABEL[role]}</Badge>
          </div>
          <p className="mt-1 text-sm leading-relaxed text-neutral-400">{text}</p>
        </div>
      </div>
      {role === 'superusuario' && (
        <Link to="/admin" className="text-sm font-medium text-primary-300 hover:text-primary-200">
          Ir a administración →
        </Link>
      )}
      {role === 'visor' && <Button onClick={onSubscribe}>Activar suscripción</Button>}
    </Card>
  );
}

/** The email not confirmed yet: it is needed to create tournaments; another link on request. */
function ConfirmEmailCard({ email }: { email: string }) {
  const toast = useToast();
  const [sending, setSending] = useState(false);
  const send = () => {
    setSending(true);
    accountApi.resendVerification(email).then(
      () => {
        setSending(false);
        toast.success('Enlace enviado', `Revisa ${email} (también la carpeta de spam).`);
      },
      (failure: unknown) => {
        setSending(false);
        toast.error('No se pudo enviar', failureText(failure, 'Inténtalo de nuevo en un rato.'));
      },
    );
  };
  return (
    <Card className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-tertiary-500/15 text-tertiary-300">
          <MailWarning className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-base font-semibold text-white">Confirma tu correo</h2>
          <p className="mt-1 text-sm leading-relaxed text-neutral-400">
            Lo necesitas para crear torneos. Abre el enlace que te enviamos a{' '}
            <span className="break-all text-neutral-200">{email}</span>.
          </p>
        </div>
      </div>
      <Button variant="outlined" onClick={send} disabled={sending}>
        <Send className="size-4" aria-hidden="true" />
        {sending ? 'Enviando…' : 'Enviarme otro enlace'}
      </Button>
    </Card>
  );
}

/** Their data: where to ask to see it, correct it or delete the account (Ley 1581 de 2012). */
function DataCard() {
  return (
    <Card className="flex items-start gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary-500/15 text-secondary-200">
        <ShieldCheck className="size-5" aria-hidden="true" />
      </span>
      <div>
        <h2 className="font-display text-base font-semibold text-white">Tus datos</h2>
        <p className="mt-1 text-sm leading-relaxed text-neutral-400">
          Para consultar qué datos tenemos, revocar tu autorización o borrar tu cuenta con sus
          torneos, escríbenos a <ContactEmail /> desde este correo. Los plazos y tus derechos están
          en la{' '}
          <Link to="/privacidad#derechos" className="legal-link">
            Política de privacidad
          </Link>
          .
        </p>
      </div>
    </Card>
  );
}

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; profile: Profile };

function ProfileContent() {
  const { user, updateUser } = useAuth();
  const { openPlans } = useOutletContext<AppLayoutContext>();
  const [state, setState] = useState<State>({ status: 'loading' });
  // Bumped to load the profile again (sessions closed, password changed).
  const [version, setVersion] = useState(0);
  const reload = () => {
    setVersion((value) => value + 1);
  };

  useEffect(() => {
    let active = true;
    profileApi.get().then(
      (profile) => {
        if (!active) return;
        setState({ status: 'ready', profile });
        // Its role may have changed since the page loaded (a subscription activated or ended).
        updateUser(profile.user);
      },
      (failure: unknown) => {
        if (active) {
          setState({
            status: 'error',
            message: failureText(failure, 'No se pudo cargar tu perfil.'),
          });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [version, updateUser]);

  const name = user?.name ?? '';
  return (
    <>
      <PhotoBanner src={photo('reflectores.jpg')} compact>
        <div className="flex items-center gap-4">
          <span className="grid size-16 shrink-0 place-items-center rounded-full bg-neutral-800 font-display text-xl font-semibold text-white ring-1 ring-white/15">
            {initials(name)}
          </span>
          <div className="min-w-0">
            <p className="font-display text-sm font-medium text-neutral-300">Mi perfil</p>
            <h1 className="mt-1 truncate title-page leading-tight">{name}</h1>
            <p className="mt-1 flex items-center gap-1.5 truncate text-sm text-neutral-200">
              {user?.verified === false ? (
                <MailWarning className="size-4 shrink-0 text-tertiary-300" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="size-4 shrink-0 text-secondary-400" aria-hidden="true" />
              )}
              {user?.email}
              {user?.verified === false && <span className="sr-only"> (sin confirmar)</span>}
            </p>
          </div>
        </div>
      </PhotoBanner>

      <div className="page-container page-stack pb-16 sm:pb-24">
        {/* Loading: the summary and the account's cards, where they will be. */}
        {state.status === 'loading' && (
          <SkeletonArea label="Cargando tu perfil…" className="flex flex-col gap-3">
            <Skeleton className="h-24 rounded-3xl" />
            <Skeleton className="h-16 rounded-3xl" />
            <Skeleton className="mt-5 h-56 rounded-3xl" />
          </SkeletonArea>
        )}
        {state.status === 'error' && <Problem>{state.message}</Problem>}
        {state.status === 'ready' && (
          <>
            <div className="flex flex-col gap-3">
              <Summary summary={state.profile.summary} />
              <Link
                to="/mis-torneos"
                className="self-end text-xs font-medium text-primary-300 hover:text-primary-200"
              >
                Ver mis torneos →
              </Link>
            </div>
            {!state.profile.user.verified && <ConfirmEmailCard email={state.profile.user.email} />}
            <SubscriptionCard account={state.profile.user} onSubscribe={openPlans} />
            <div className="grid items-start gap-6 lg:grid-cols-2 lg:gap-8">
              <AccountCard profile={state.profile} />
              <PasswordCard onChanged={reload} />
            </div>
            <SessionsCard sessions={state.profile.summary.sessions} onClosed={reload} />
            <DataCard />
          </>
        )}
      </div>
    </>
  );
}

/** Mi perfil; without a session, a call to log in. */
export function ProfilePage() {
  const { openLogin } = useOutletContext<AppLayoutContext>();
  const { user, checking } = useAuth();

  if (checking) {
    return <Loader label="Revisando tu sesión…" className="page-container py-20" />;
  }
  if (!user) {
    return (
      <div className="page-container py-10 sm:py-16">
        <EmptyState
          icon={LogIn}
          title="Inicia sesión"
          text="Tu perfil aparece aquí cuando entras con tu cuenta de organizador."
        >
          <Button onClick={openLogin}>
            <LogIn className="size-4" aria-hidden="true" />
            Iniciar sesión
          </Button>
        </EmptyState>
      </div>
    );
  }
  // Keyed by account: logging in with another one loads its own profile.
  return <ProfileContent key={user.id} />;
}
