import {
  CheckCircle2,
  KeyRound,
  LoaderCircle,
  LogIn,
  LogOut,
  MonitorSmartphone,
  Save,
  TriangleAlert,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { profileApi, type Profile, type ProfileSummary } from '../../api/auth.ts';
import { ApiError } from '../../api/client.ts';
import { useToast } from '../../components/toast/toastContext.ts';
import { Button } from '../../components/ui/Button.tsx';
import { Card } from '../../components/ui/Card.tsx';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import { Field, Input } from '../../components/ui/form.tsx';
import { PhotoBanner } from '../../components/ui/PhotoBanner.tsx';
import { photo } from '../../components/ui/photos.ts';
import { useAuth } from '../../features/auth/authContext.ts';
import { initials } from '../../features/auth/initials.ts';
import type { AppLayoutContext } from '../../layouts/AppLayout.tsx';

// Mi perfil: the logged-in organizer's own account. A summary of its tournaments, its name, its
// password (the current one is asked; the other devices are logged out) and its open sessions.

const failureText = (failure: unknown, fallback: string) =>
  failure instanceof ApiError ? failure.message : fallback;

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
      <h2 className="font-display text-base font-semibold text-white">{title}</h2>
      <p className="mt-1 text-sm text-neutral-400">{text}</p>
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
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {stats.map((stat) => (
        <li
          key={stat.label}
          className="rounded-2xl border border-white/10 bg-neutral-900/45 px-4 py-3 backdrop-blur-sm"
        >
          <p className="font-poster text-3xl leading-none tracking-tight text-white tabular-nums">
            {stat.value.toLocaleString('es')}
          </p>
          <p className="mt-1 text-xs text-neutral-400">{stat.label}</p>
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

  return (
    <Card className="flex flex-col gap-5">
      <CardTitle title="Datos de la cuenta" text="Tu nombre aparece en el menú de la cuenta." />
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (saving || !changed) return;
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
        <Field id="profile-name" label="Nombre" required hint="De 2 a 80 caracteres.">
          <Input
            id="profile-name"
            required
            minLength={2}
            maxLength={80}
            autoComplete="name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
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

  return (
    <Card className="flex flex-col gap-5">
      <CardTitle
        title="Contraseña"
        text="Al cambiarla se cierra la sesión en tus otros dispositivos; en este sigues dentro."
      />
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (saving || mismatch) return;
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
        <Field id="profile-current" label="Contraseña actual" required>
          <Input
            id="profile-current"
            type="password"
            required
            autoComplete="current-password"
            value={current}
            onChange={(event) => {
              setCurrent(event.target.value);
            }}
          />
        </Field>
        <Field
          id="profile-password"
          label="Contraseña nueva"
          required
          hint="De 8 caracteres o más."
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
            }}
          />
        </Field>
        <Field
          id="profile-repeat"
          label="Repite la contraseña nueva"
          required
          error={mismatch ? 'No coincide con la nueva.' : undefined}
        >
          <Input
            id="profile-repeat"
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
        <Button type="submit" disabled={saving || mismatch}>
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

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; profile: Profile };

function ProfileContent() {
  const { user } = useAuth();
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
        if (active) setState({ status: 'ready', profile });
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
  }, [version]);

  const name = user?.name ?? '';
  return (
    <div className="page-container flex flex-col gap-6 py-6 sm:py-8">
      <PhotoBanner src={photo('reflectores.jpg')} compact>
        <div className="flex items-center gap-4">
          <span className="grid size-16 shrink-0 place-items-center rounded-full bg-primary-500/25 font-display text-xl font-bold text-primary-100 ring-2 ring-primary-400/50">
            {initials(name)}
          </span>
          <div className="min-w-0">
            <p className="font-display text-xs font-semibold tracking-[0.2em] text-neutral-300 uppercase">
              Mi perfil
            </p>
            <h1 className="truncate font-poster text-[clamp(1.75rem,4vw,2.75rem)] leading-tight tracking-tight text-white uppercase">
              {name}
            </h1>
            <p className="flex items-center gap-1.5 truncate text-sm text-neutral-300">
              <CheckCircle2 className="size-4 shrink-0 text-secondary-400" aria-hidden="true" />
              {user?.email}
            </p>
          </div>
        </div>
      </PhotoBanner>

      {state.status === 'loading' && (
        <p className="flex items-center gap-2 text-sm text-neutral-400">
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          Cargando tu perfil…
        </p>
      )}
      {state.status === 'error' && <Problem>{state.message}</Problem>}
      {state.status === 'ready' && (
        <>
          <div className="flex flex-col gap-2">
            <Summary summary={state.profile.summary} />
            <Link
              to="/mis-torneos"
              className="self-end text-xs font-medium text-primary-300 hover:text-primary-200"
            >
              Ver mis torneos →
            </Link>
          </div>
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <AccountCard profile={state.profile} />
            <PasswordCard onChanged={reload} />
          </div>
          <SessionsCard sessions={state.profile.summary.sessions} onClosed={reload} />
        </>
      )}
    </div>
  );
}

/** Mi perfil; without a session, a call to log in. */
export function ProfilePage() {
  const { openLogin } = useOutletContext<AppLayoutContext>();
  const { user, checking } = useAuth();

  if (checking) {
    return (
      <p className="page-container flex items-center gap-2 py-10 text-sm text-neutral-400">
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
        Revisando tu sesión…
      </p>
    );
  }
  if (!user) {
    return (
      <div className="page-container py-6 sm:py-8">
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
