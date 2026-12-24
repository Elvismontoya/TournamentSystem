import { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useToast } from '../components/toast/toastContext.ts';
import { createStep } from '../api/auth.ts';
import { useAuth } from '../features/auth/authContext.ts';
import { ConfirmEmailModal } from '../pages/account/ConfirmEmailModal.tsx';
import { SubscriptionModal } from '../pages/account/SubscriptionModal.tsx';
import { CreateTournamentModal } from '../pages/admin/CreateTournamentModal.tsx';
import { LoginModal } from '../pages/auth/LoginModal.tsx';
import { SiteFooter } from './SiteFooter.tsx';
import { TopBar } from './TopBar.tsx';
import { usePageTitle } from './usePageTitle.ts';

/** Shared with child pages through useOutletContext(). */
export interface AppLayoutContext {
  /**
   * Opens the creation wizard; without a session, the login first (then the wizard); without a
   * subscription (a «visor»), the plans; with the email not confirmed, how to confirm it.
   */
  openCreateTournament: () => void;
  openLogin: () => void;
  /** The subscription's plans (to subscribe, or again once it ended). */
  openPlans: () => void;
}

type OpenModal = 'create' | 'plans' | 'confirm' | 'login' | null;

export function AppLayout() {
  const { user, checking, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { pathname, key } = useLocation();
  usePageTitle();
  const [openModal, setOpenModal] = useState<OpenModal>(null);
  // The login opened to create a tournament: once logged in, the wizard opens.
  const [thenCreate, setThenCreate] = useState(false);

  const context: AppLayoutContext = {
    openCreateTournament: () => {
      if (user) {
        setOpenModal(createStep(user));
        return;
      }
      setThenCreate(true);
      setOpenModal('login');
    },
    openLogin: () => {
      setThenCreate(false);
      setOpenModal('login');
    },
    openPlans: () => {
      setThenCreate(false);
      setOpenModal(user ? 'plans' : 'login');
    },
  };
  const closeModal = () => {
    setOpenModal(null);
  };

  // Sent from the public pages' navbar (?accion=entrar / crear): its login or its wizard opens
  // (the wizard, without a session, after the login), once the saved session is known.
  const [params, setParams] = useSearchParams();
  const action = params.get('accion');
  const sent = !checking && (action === 'entrar' || action === 'crear') ? action : null;
  // Once per visit that brings it (adjusted while rendering, not in an effect).
  const [handled, setHandled] = useState<string | null>(null);
  if (sent && handled !== key) {
    setHandled(key);
    setThenCreate(sent === 'crear' && !user);
    setOpenModal(sent === 'crear' && user ? createStep(user) : 'login');
  }
  // Then out of the address, so a reload or going back doesn't open it again.
  useEffect(() => {
    if (!sent) return;
    setParams(
      (current) => {
        current.delete('accion');
        return current;
      },
      { replace: true },
    );
  }, [sent, setParams]);

  return (
    <div className="relative isolate flex min-h-svh flex-col">
      {/* The app's pages: the brand's light, still, from above (a cobalt halo under the top
          bar) and a faint one low on the right, over the canvas. The home page keeps its lights
          drifting behind it (index.css, app-light). */}
      {pathname !== '/' && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10 overflow-hidden no-print"
        >
          <div className="absolute -top-[22rem] left-1/2 h-[44rem] w-[min(110rem,160vw)] -translate-x-1/2 bg-[radial-gradient(closest-side,rgb(31_45_230/0.22),rgb(31_45_230/0.06)_55%,transparent)]" />
          <div className="absolute -right-[18rem] -bottom-[20rem] size-[44rem] bg-[radial-gradient(closest-side,rgb(61_79_240/0.08),transparent)]" />
        </div>
      )}
      {pathname === '/' && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10 overflow-hidden no-print"
        >
          <div className="absolute inset-x-0 top-0 h-[28rem] bg-linear-to-b from-primary-950/60 to-transparent" />
          <div className="app-light app-light-a" />
          <div className="app-light app-light-b" />
          <div className="app-light app-light-c" />
          <div className="app-light app-light-d" />
        </div>
      )}
      {/* For keyboard users: straight past the top bar to the page (shown when reached). */}
      <a
        href="#contenido"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById('contenido')?.focus();
        }}
        className="sr-only rounded-xl bg-primary-600 px-4 py-2 font-display text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        Saltar al contenido
      </a>
      <TopBar
        onLogin={context.openLogin}
        onCreate={context.openCreateTournament}
        onLogout={() => {
          // Out of whatever was open (a tournament, Mis torneos) first, straight to the home
          // page; then the session ends.
          void navigate('/');
          void logout().then(() => {
            toast.info('Sesión cerrada', 'Vuelve a iniciar sesión para administrar tus torneos.');
          });
        }}
      />

      <main id="contenido" tabIndex={-1} className="flex-1 scroll-mt-20 outline-none">
        <Outlet context={context} />
      </main>
      {/* The home page has its own foot, with the same legal links. */}
      {pathname !== '/' && <SiteFooter />}

      {user && <CreateTournamentModal open={openModal === 'create'} onClose={closeModal} />}
      {user && (
        <SubscriptionModal
          open={openModal === 'plans'}
          user={user}
          onClose={closeModal}
          onActivated={(account) => {
            setOpenModal(createStep(account));
          }}
        />
      )}
      {user && (
        <ConfirmEmailModal
          open={openModal === 'confirm'}
          user={user}
          onClose={closeModal}
          onConfirmed={(account) => {
            setOpenModal(createStep(account));
          }}
        />
      )}
      <LoginModal
        open={openModal === 'login'}
        reason={thenCreate ? 'Inicia sesión para crear un torneo.' : undefined}
        onClose={closeModal}
        onLoggedIn={(account, created) => {
          // Logged in to join a broadcast (its link) or to run one: it stays there.
          if (pathname.startsWith('/transmision')) {
            toast.success(created ? 'Cuenta creada' : 'Sesión iniciada', `Hola, ${account.name}.`);
            setThenCreate(false);
            return;
          }
          if (created) {
            toast.success(
              'Cuenta creada',
              `Hola, ${account.name}. Te enviamos un enlace para confirmar tu correo.`,
            );
          } else {
            toast.success('Sesión iniciada', `Hola, ${account.name}. Estos son tus torneos.`);
          }
          // To «Mis torneos»; if the login was to create a tournament, the wizard opens there.
          void navigate('/mis-torneos');
          if (thenCreate) setOpenModal(createStep(account));
          setThenCreate(false);
        }}
      />
    </div>
  );
}
