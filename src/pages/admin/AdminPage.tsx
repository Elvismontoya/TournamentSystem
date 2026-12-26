import {
  Ban,
  EyeOff,
  ExternalLink,
  Lock,
  MailCheck,
  RotateCw,
  Search,
  ShieldCheck,
  Trophy,
  UserCheck,
  UserRound,
  Users,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  adminApi,
  type AccountFilter,
  type AdminAccount,
  type AdminTournament,
  type PageOf,
  type PlatformStats,
  type PlatformTotals,
} from '../../api/admin.ts';
import type { SubscriptionPlan } from '../../api/auth.ts';
import { ApiError } from '../../api/client.ts';
import { Modal } from '../../components/Modal.tsx';
import { useToast } from '../../components/toast/toastContext.ts';
import { Badge } from '../../components/ui/Badge.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Card } from '../../components/ui/Card.tsx';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import { Loader } from '../../components/ui/Loader.tsx';
import { Pagination } from '../../components/ui/Pagination.tsx';
import { PhotoBanner } from '../../components/ui/PhotoBanner.tsx';
import { photo } from '../../components/ui/photos.ts';
import { Skeleton, SkeletonArea } from '../../components/ui/Skeleton.tsx';
import { useAuth } from '../../features/auth/authContext.ts';
import {
  dateText,
  PLAN_LABEL,
  ROLE_LABEL,
  subscriptionEnd,
  suspensionLabel,
} from '../../features/auth/roles.ts';
import { AdminStats } from './AdminStats.tsx';
import { SuspendAccountModal } from './SuspendAccountModal.tsx';

// The superuser's panel: the platform's totals, every account with its role and subscription
// (activated, renewed or ended by hand until the payment gateway does it) and its suspension
// (until a day, or blocked), every tournament with its owner (the superuser opens and changes
// any of them), and the platform's statistics. Anyone else gets «Página no encontrada», as the
// API answers them.

const failureText = (failure: unknown, fallback: string) =>
  failure instanceof ApiError ? failure.message : fallback;

/** `value`, once it has stayed the same for a moment (a search typed). */
function useSettled<T>(value: T, delay = 300): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => {
      setSettled(value);
    }, delay);
    return () => {
      clearTimeout(timer);
    };
  }, [value, delay]);
  return settled;
}

type Loaded<T> =
  { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; data: T };

/** Loads `load()` again whenever `key` changes; `reload` asks again with the same key. */
function useLoaded<T>(load: () => Promise<T>, key: string, fallback: string) {
  const [state, setState] = useState<Loaded<T>>({ status: 'loading' });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    load().then(
      (data) => {
        if (active) setState({ status: 'ready', data });
      },
      (failure: unknown) => {
        if (active) setState({ status: 'error', message: failureText(failure, fallback) });
      },
    );
    return () => {
      active = false;
    };
    // `load` is a new function each render; `key` says what it asks for.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version]);
  return {
    state,
    reload: () => {
      setVersion((value) => value + 1);
    },
  };
}

function Totals({ totals }: { totals: PlatformTotals }) {
  const items = [
    { value: totals.accounts, label: totals.accounts === 1 ? 'cuenta' : 'cuentas' },
    { value: totals.organizers, label: totals.organizers === 1 ? 'organizador' : 'organizadores' },
    { value: totals.visors, label: totals.visors === 1 ? 'visor' : 'visores' },
    { value: totals.tournaments, label: totals.tournaments === 1 ? 'torneo' : 'torneos' },
    {
      value: totals.publicTournaments,
      label: totals.publicTournaments === 1 ? 'torneo público' : 'torneos públicos',
    },
    { value: totals.suspended, label: totals.suspended === 1 ? 'suspendida' : 'suspendidas' },
  ];
  return (
    <Card className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-6">
      {items.map(({ value, label }) => (
        <div key={label}>
          <p className="font-display text-3xl font-semibold tracking-[-0.03em] text-white tabular-nums">
            {value}
          </p>
          <p className="mt-0.5 text-sm text-neutral-400">{label}</p>
        </div>
      ))}
    </Card>
  );
}

/** A choice among a few, as chips (the role filter, the panel's view). */
function Chips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => {
        const chosen = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={chosen}
            onClick={() => {
              onChange(option.value);
            }}
            className={`h-9 rounded-xl border px-3 font-display text-sm font-medium transition-colors ${
              chosen
                ? 'border-primary-400/60 bg-primary-500/[0.14] text-white'
                : 'border-white/10 text-neutral-300 hover:border-primary-400/50 hover:bg-primary-500/[0.06] hover:text-white'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label className="relative block w-full sm:max-w-sm">
      <span className="sr-only">Buscar</span>
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-500"
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        className="h-10 w-full rounded-xl border border-white/10 bg-neutral-950/50 pr-3 pl-9 text-sm text-neutral-100 transition-[border-color,box-shadow] duration-150 placeholder:text-neutral-500 hover:border-white/20 focus:border-primary-500 focus:ring-3 focus:ring-primary-500/20 focus:outline-none"
      />
    </label>
  );
}

function ListProblem({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
    >
      <span className="flex-1">{message}</span>
      <Button variant="ghost" className="h-9" onClick={onRetry}>
        <RotateCw className="size-4" aria-hidden="true" />
        Reintentar
      </Button>
    </div>
  );
}

function ListLoading() {
  return (
    <SkeletonArea label="Cargando…" className="flex flex-col gap-2">
      {['a', 'b', 'c', 'd'].map((key) => (
        <Skeleton key={key} className="h-20 rounded-2xl" />
      ))}
    </SkeletonArea>
  );
}

/** One line of a list: a hairline card. */
function Row({ children }: { children: ReactNode }) {
  return (
    <li className="flex flex-col gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 lg:flex-row lg:items-center">
      {children}
    </li>
  );
}

const PLAN_OPTIONS: SubscriptionPlan[] = ['mensual', 'anual', 'sin_vencimiento'];

/**
 * The account's subscription: activated or renewed with a plan, or ended (confirmed first); its
 * email confirmed by hand, while its link hasn't been opened; and suspending it, or lifting its
 * suspension (confirmed first). Never a superuser's.
 */
function AccountActions({
  account,
  onChanged,
}: {
  account: AdminAccount;
  onChanged: (account: AdminAccount) => void;
}) {
  const toast = useToast();
  const [plan, setPlan] = useState<SubscriptionPlan>('mensual');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [suspending, setSuspending] = useState(false);
  const [lifting, setLifting] = useState(false);

  const confirmEmail = () => {
    setBusy(true);
    adminApi.confirm(account.id).then(
      (changed) => {
        setBusy(false);
        onChanged(changed);
        toast.success(
          'Correo confirmado',
          `${changed.name} ya puede crear torneos (si tiene suscripción).`,
        );
      },
      (failure: unknown) => {
        setBusy(false);
        toast.error('No se pudo confirmar', failureText(failure, 'Inténtalo de nuevo.'));
      },
    );
  };
  const confirmButton = !account.verified && (
    <Button
      variant="outlined"
      className="h-9"
      disabled={busy}
      onClick={confirmEmail}
      title="Para cuando el enlace de confirmación no le llegó: lo necesita para crear torneos."
    >
      <MailCheck className="size-4" aria-hidden="true" />
      Confirmar correo
    </Button>
  );

  if (account.role === 'superusuario') {
    return confirmButton || <p className="text-sm text-neutral-500">Acceso total</p>;
  }

  const activate = () => {
    setBusy(true);
    adminApi.activate(account.id, plan).then(
      (changed) => {
        setBusy(false);
        onChanged(changed);
        toast.success(
          account.subscription ? 'Suscripción renovada' : 'Suscripción activada',
          `${changed.name} ya puede crear torneos. ${changed.subscription ? subscriptionEnd(changed.subscription) : ''}.`,
        );
      },
      (failure: unknown) => {
        setBusy(false);
        toast.error('No se pudo activar', failureText(failure, 'Inténtalo de nuevo.'));
      },
    );
  };

  const deactivate = () => {
    setBusy(true);
    adminApi.deactivate(account.id).then(
      (changed) => {
        setBusy(false);
        setConfirming(false);
        onChanged(changed);
        toast.info('Suscripción quitada', `${changed.name} pasó a visor.`);
      },
      (failure: unknown) => {
        setBusy(false);
        toast.error('No se pudo quitar', failureText(failure, 'Inténtalo de nuevo.'));
      },
    );
  };

  const lift = () => {
    setBusy(true);
    adminApi.lift(account.id).then(
      (changed) => {
        setBusy(false);
        setLifting(false);
        onChanged(changed);
        toast.success(
          'Cuenta reactivada',
          `${changed.name} ya puede entrar y sus torneos se ven de nuevo.`,
        );
      },
      (failure: unknown) => {
        setBusy(false);
        toast.error('No se pudo reactivar', failureText(failure, 'Inténtalo de nuevo.'));
      },
    );
  };

  return (
    <div className="flex flex-wrap items-center gap-2 lg:justify-end">
      {confirmButton}
      {account.suspension ? (
        <Button
          variant="outlined"
          className="h-9"
          disabled={busy}
          onClick={() => {
            setLifting(true);
          }}
        >
          <UserCheck className="size-4" aria-hidden="true" />
          Reactivar
        </Button>
      ) : (
        <Button
          variant="ghost"
          className="h-9"
          disabled={busy}
          onClick={() => {
            setSuspending(true);
          }}
        >
          <Ban className="size-4" aria-hidden="true" />
          Suspender
        </Button>
      )}
      <SuspendAccountModal
        open={suspending}
        account={account}
        onClose={() => {
          setSuspending(false);
        }}
        onSuspended={(changed) => {
          setSuspending(false);
          onChanged(changed);
          toast.info(
            changed.suspension?.until === null ? 'Cuenta bloqueada' : 'Cuenta suspendida',
            `Se cerraron las sesiones de ${changed.name} y sus torneos dejaron de verse.`,
          );
        }}
      />
      <Modal
        open={lifting}
        onClose={() => {
          setLifting(false);
        }}
        title="Reactivar la cuenta"
        description={`${account.name} podrá volver a entrar y sus torneos se verán de nuevo (página pública, transmisión y árbitros).`}
      >
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            variant="ghost"
            onClick={() => {
              setLifting(false);
            }}
          >
            Cancelar
          </Button>
          <Button disabled={busy} onClick={lift}>
            {busy ? 'Reactivando…' : 'Reactivar cuenta'}
          </Button>
        </div>
      </Modal>
      <label className="sr-only" htmlFor={`plan-${account.id}`}>
        Plan para {account.name}
      </label>
      <select
        id={`plan-${account.id}`}
        value={plan}
        onChange={(event) => {
          setPlan(event.target.value as SubscriptionPlan);
        }}
        className="h-9 rounded-xl border border-white/10 bg-neutral-950/60 px-2.5 text-sm text-neutral-100 hover:border-white/20 focus:border-primary-500 focus:ring-3 focus:ring-primary-500/20 focus:outline-none"
      >
        {PLAN_OPTIONS.map((option) => (
          <option key={option} value={option}>
            {PLAN_LABEL[option]}
          </option>
        ))}
      </select>
      <Button
        variant="soft"
        className="h-9"
        disabled={busy}
        onClick={activate}
        title={
          account.subscription
            ? 'Un plan mensual o anual suma desde donde termina el actual; otro plan lo reemplaza desde hoy.'
            : undefined
        }
      >
        {account.subscription ? 'Renovar' : 'Activar'}
      </Button>
      {account.subscription && (
        <Button
          variant="danger-outlined"
          className="h-9"
          disabled={busy}
          onClick={() => {
            setConfirming(true);
          }}
        >
          Quitar
        </Button>
      )}
      <Modal
        open={confirming}
        onClose={() => {
          setConfirming(false);
        }}
        title="Quitar la suscripción"
        description={`${account.name} pasará a visor: no podrá crear torneos y los suyos quedarán en solo lectura (sus páginas públicas siguen).`}
      >
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            variant="ghost"
            onClick={() => {
              setConfirming(false);
            }}
          >
            Cancelar
          </Button>
          <Button variant="danger" disabled={busy} onClick={deactivate}>
            {busy ? 'Quitando…' : 'Quitar suscripción'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}

type RoleFilter = AccountFilter | 'todas';

const ROLE_FILTERS: { value: RoleFilter; label: string }[] = [
  { value: 'todas', label: 'Todas' },
  { value: 'visor', label: 'Visores' },
  { value: 'organizador', label: 'Organizadores' },
  { value: 'superusuario', label: 'Superusuario' },
  { value: 'suspendida', label: 'Suspendidas' },
];

function AccountsView({ onTotalsChanged }: { onTotalsChanged: () => void }) {
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<RoleFilter>('todas');
  const [page, setPage] = useState(1);
  const settled = useSettled(search);
  const { state, reload } = useLoaded<PageOf<AdminAccount>>(
    () => adminApi.accounts(settled, role === 'todas' ? null : role, page),
    `${settled}|${role}|${String(page)}`,
    'No se pudieron cargar las cuentas.',
  );
  // An account changed in place (its subscription), until the list is asked again.
  const [changed, setChanged] = useState<Record<string, AdminAccount>>({});

  return (
    <section aria-label="Cuentas" className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchBox
          value={search}
          placeholder="Buscar por nombre o correo"
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
        />
        <Chips
          label="Rol"
          options={ROLE_FILTERS}
          value={role}
          onChange={(value) => {
            setRole(value);
            setPage(1);
            setChanged({});
          }}
        />
      </div>
      {state.status === 'loading' && <ListLoading />}
      {state.status === 'error' && <ListProblem message={state.message} onRetry={reload} />}
      {state.status === 'ready' && state.data.items.length === 0 && (
        <p className="py-8 text-center text-sm text-neutral-400">
          Ninguna cuenta coincide con la búsqueda.
        </p>
      )}
      {state.status === 'ready' && state.data.items.length > 0 && (
        <>
          <ul className="flex flex-col gap-2">
            {state.data.items.map((listed) => {
              const account = changed[listed.id] ?? listed;
              return (
                <Row key={account.id}>
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/[0.06] text-neutral-300">
                      <UserRound className="size-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-display font-semibold text-white">
                          {account.name}
                        </p>
                        <Badge tone={account.role === 'visor' ? 'neutral' : 'primary'}>
                          {ROLE_LABEL[account.role]}
                        </Badge>
                        {!account.verified && <Badge tone="tertiary">Sin confirmar</Badge>}
                        {account.suspension && (
                          <Badge tone="danger">
                            <Ban className="size-3" aria-hidden="true" />
                            {suspensionLabel(account.suspension)}
                          </Badge>
                        )}
                      </div>
                      <p className="truncate text-sm text-neutral-400">{account.email}</p>
                      {account.suspension && (
                        <p className="mt-1 text-sm text-red-200/90">
                          Motivo: {account.suspension.reason}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-neutral-500">
                        {account.subscription
                          ? `${PLAN_LABEL[account.subscription.plan]} · ${subscriptionEnd(account.subscription)}`
                          : 'Sin suscripción'}
                        {' · '}
                        {account.tournaments} {account.tournaments === 1 ? 'torneo' : 'torneos'}
                        {account.broadcasts > 0 &&
                          ` · ${String(account.broadcasts)} ${account.broadcasts === 1 ? 'transmisión' : 'transmisiones'}`}
                        {' · '}Desde el {dateText(account.created)}
                        {' · '}
                        {account.lastAccess
                          ? `Último acceso el ${dateText(account.lastAccess)}`
                          : 'Sin accesos registrados'}
                      </p>
                    </div>
                  </div>
                  <AccountActions
                    account={account}
                    onChanged={(next) => {
                      setChanged((current) => ({ ...current, [next.id]: next }));
                      onTotalsChanged();
                    }}
                  />
                </Row>
              );
            })}
          </ul>
          <Pagination
            page={page}
            pageSize={state.data.pageSize}
            total={state.data.total}
            label="cuentas"
            onPageChange={setPage}
          />
        </>
      )}
    </section>
  );
}

function TournamentsView() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const settled = useSettled(search);
  const { state, reload } = useLoaded<PageOf<AdminTournament>>(
    () => adminApi.tournaments(settled, page),
    `${settled}|${String(page)}`,
    'No se pudieron cargar los torneos.',
  );

  return (
    <section aria-label="Torneos" className="flex flex-col gap-4">
      <SearchBox
        value={search}
        placeholder="Buscar por torneo u organizador"
        onChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
      />
      {state.status === 'loading' && <ListLoading />}
      {state.status === 'error' && <ListProblem message={state.message} onRetry={reload} />}
      {state.status === 'ready' && state.data.items.length === 0 && (
        <p className="py-8 text-center text-sm text-neutral-400">
          Ningún torneo coincide con la búsqueda.
        </p>
      )}
      {state.status === 'ready' && state.data.items.length > 0 && (
        <>
          <ul className="flex flex-col gap-2">
            {state.data.items.map((tournament) => (
              <Row key={tournament.slug}>
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-500/15 text-primary-200">
                    <Trophy className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/torneos/${encodeURIComponent(tournament.slug)}`}
                        className="truncate font-display font-semibold text-white hover:text-primary-200"
                      >
                        {tournament.name}
                      </Link>
                      {!tournament.editable && (
                        <Badge tone="tertiary">
                          <Lock className="size-3" aria-hidden="true" />
                          Solo lectura
                        </Badge>
                      )}
                      {tournament.ownerSuspended && (
                        <Badge tone="danger">
                          <EyeOff className="size-3" aria-hidden="true" />
                          Oculto: cuenta suspendida
                        </Badge>
                      )}
                    </div>
                    <p className="truncate text-sm text-neutral-400">
                      {tournament.owner.name} · {tournament.owner.email}
                    </p>
                    <p className="mt-1 text-xs text-neutral-500">
                      {tournament.registered}{' '}
                      {tournament.registered === 1 ? 'inscrito' : 'inscritos'}
                      {tournament.startDate &&
                        ` · Empieza el ${dateText(`${tournament.startDate}T12:00:00Z`)}`}
                      {' · '}Creado el {dateText(tournament.created)}
                    </p>
                  </div>
                </div>
                {tournament.publicCode && (
                  <a
                    href={`/resultados/${encodeURIComponent(tournament.publicCode)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 self-start text-sm font-medium text-primary-300 hover:text-primary-200 lg:self-center"
                  >
                    Página pública
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                    <span className="sr-only">(se abre en una pestaña nueva)</span>
                  </a>
                )}
              </Row>
            ))}
          </ul>
          <Pagination
            page={page}
            pageSize={state.data.pageSize}
            total={state.data.total}
            label="torneos"
            onPageChange={setPage}
          />
        </>
      )}
    </section>
  );
}

/** The statistics, asked each time the view opens. */
function StatsView() {
  const { state, reload } = useLoaded<PlatformStats>(
    () => adminApi.stats(),
    'stats',
    'No se pudieron cargar las estadísticas.',
  );
  if (state.status === 'loading') {
    return (
      <SkeletonArea label="Cargando las estadísticas…" className="flex flex-col gap-4">
        <Skeleton className="h-80 rounded-3xl" />
        <Skeleton className="h-56 rounded-3xl" />
      </SkeletonArea>
    );
  }
  if (state.status === 'error') return <ListProblem message={state.message} onRetry={reload} />;
  return <AdminStats stats={state.data} />;
}

type View = 'cuentas' | 'torneos' | 'estadisticas';

function AdminContent() {
  const [view, setView] = useState<View>('cuentas');
  const totals = useLoaded(() => adminApi.totals(), 'totals', 'No se pudieron cargar los totales.');

  return (
    <>
      <PhotoBanner src={photo('estadio-noche.jpg')}>
        <p className="flex items-center gap-1.5 font-display text-sm font-medium text-neutral-300">
          <ShieldCheck className="size-4" aria-hidden="true" />
          Superusuario
        </p>
        <h1 className="mt-2 title-page">Administración</h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-neutral-200 sm:text-base">
          Las cuentas de la plataforma, sus suscripciones, todos los torneos y las estadísticas.
        </p>
      </PhotoBanner>

      <div className="page-container page-stack pb-16 sm:pb-24">
        {totals.state.status === 'ready' ? (
          <Totals totals={totals.state.data} />
        ) : totals.state.status === 'loading' ? (
          <SkeletonArea label="Cargando los totales…">
            <Skeleton className="h-28 rounded-3xl" />
          </SkeletonArea>
        ) : (
          <ListProblem message={totals.state.message} onRetry={totals.reload} />
        )}

        <div className="flex flex-col gap-5">
          <Chips
            label="Vista"
            options={[
              { value: 'cuentas', label: 'Cuentas' },
              { value: 'torneos', label: 'Torneos' },
              { value: 'estadisticas', label: 'Estadísticas' },
            ]}
            value={view}
            onChange={setView}
          />
          {view === 'cuentas' && <AccountsView onTotalsChanged={totals.reload} />}
          {view === 'torneos' && <TournamentsView />}
          {view === 'estadisticas' && <StatsView />}
        </div>
      </div>
    </>
  );
}

/** The panel, only for the superuser (anyone else: page not found). */
export function AdminPage() {
  const { user, checking } = useAuth();
  if (checking) {
    return <Loader label="Comprobando la sesión…" className="page-container py-20" />;
  }
  if (user?.role !== 'superusuario') {
    return (
      <div className="page-container py-10 sm:py-16">
        <EmptyState
          icon={Users}
          title="Página no encontrada"
          text="Esta página no existe o no tienes acceso a ella."
        />
      </div>
    );
  }
  return <AdminContent />;
}
