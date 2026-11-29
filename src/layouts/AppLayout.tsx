import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { CreateTournamentModal } from '../pages/admin/CreateTournamentModal.tsx';
import { LoginModal } from '../pages/auth/LoginModal.tsx';
import { TopBar } from './TopBar.tsx';

/** Shared with child pages through useOutletContext(). */
export interface AppLayoutContext {
  openCreateTournament: () => void;
  openLogin: () => void;
}

type OpenModal = 'create' | 'login' | null;

export function AppLayout() {
  const [openModal, setOpenModal] = useState<OpenModal>(null);

  const context: AppLayoutContext = {
    openCreateTournament: () => {
      setOpenModal('create');
    },
    openLogin: () => {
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
      <TopBar onLogout={context.openLogin} />

      <main className="flex-1">
        <Outlet context={context} />
      </main>

      <CreateTournamentModal open={openModal === 'create'} onClose={closeModal} />
      <LoginModal open={openModal === 'login'} onClose={closeModal} />
    </div>
  );
}
