import { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { useToast } from '../components/toast/toastContext.ts';
import { useAuth } from '../features/auth/authContext.ts';
import { CreateTournamentModal } from '../pages/admin/CreateTournamentModal.tsx';
import { LoginModal } from '../pages/auth/LoginModal.tsx';
import { TopBar } from './TopBar.tsx';

/** Shared with child pages through useOutletContext(). */
export interface AppLayoutContext {
  /** Opens the creation wizard; without a session, the login first (then the wizard). */
  openCreateTournament: () => void;
  openLogin: () => void;
}

type OpenModal = 'create' | 'login' | null;

export function AppLayout() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [openModal, setOpenModal] = useState<OpenModal>(null);
  // The login opened to create a tournament: once logged in, the wizard opens.
  const [thenCreate, setThenCreate] = useState(false);

  const context: AppLayoutContext = {
    openCreateTournament: () => {
      if (user) {
        setOpenModal('create');
        return;
      }
      setThenCreate(true);
      setOpenModal('login');
    },
    openLogin: () => {
      setThenCreate(false);
      setOpenModal('login');
    },
  };
  const closeModal = () => {
    setOpenModal(null);
  };

  return (
    <div className="relative isolate flex min-h-svh flex-col">
      {/* The app's background on every page: a cobalt glow at the top and lights drifting
          slowly (index.css, app-light). Fixed, behind everything, never in the way. */}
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
      <TopBar
        onLogin={context.openLogin}
        onLogout={() => {
          // Out of whatever was open (a tournament, Mis torneos) first, straight to the home
          // page; then the session ends.
          void navigate('/');
          void logout().then(() => {
            toast.info('Sesión cerrada', 'Vuelve a iniciar sesión para administrar tus torneos.');
          });
        }}
      />

      <main className="flex-1">
        <Outlet context={context} />
      </main>

      {user && <CreateTournamentModal open={openModal === 'create'} onClose={closeModal} />}
      <LoginModal
        open={openModal === 'login'}
        reason={thenCreate ? 'Inicia sesión para crear un torneo.' : undefined}
        onClose={closeModal}
        onLoggedIn={(account) => {
          toast.success('Sesión iniciada', `Hola, ${account.name}. Estos son tus torneos.`);
          // To «Mis torneos»; if the login was to create a tournament, the wizard opens there.
          void navigate('/mis-torneos');
          if (thenCreate) setOpenModal('create');
          setThenCreate(false);
        }}
      />
    </div>
  );
}
