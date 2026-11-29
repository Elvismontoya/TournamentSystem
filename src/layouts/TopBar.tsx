import { LogIn, Trophy } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../features/auth/authContext.ts';
import { UserMenu } from './UserMenu.tsx';

interface TopBarProps {
  onLogin: () => void;
  onLogout: () => void;
}

export function TopBar({ onLogin, onLogout }: TopBarProps) {
  const { user, checking } = useAuth();
  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-canvas/80 backdrop-blur-xl">
      <div className="page-container flex h-16 items-center gap-3">
        {/* The name as a poster wordmark, like the home page's headlines. */}
        <Link to="/" className="flex shrink-0 items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-full bg-primary-600 text-white shadow-lg shadow-primary-600/30">
            <Trophy className="size-4.5" aria-hidden="true" />
          </span>
          <span className="hidden font-poster text-2xl leading-none tracking-tight text-white uppercase sm:block">
            Tournament<span className="text-primary-300"> System</span>
          </span>
        </Link>

        <nav aria-label="Principal" className="ml-auto flex items-center gap-2 sm:gap-3">
          {user && (
            <NavLink
              to="/mis-torneos"
              className={({ isActive }) =>
                `flex items-center gap-2 rounded-full px-4 py-2 font-display text-xs font-semibold tracking-wider uppercase transition-colors ${
                  isActive
                    ? 'bg-white/10 text-white'
                    : 'text-neutral-300 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              <span className="size-1.5 rounded-full bg-secondary-400" aria-hidden="true" />
              Mis torneos
            </NavLink>
          )}

          {/* While a saved session is being confirmed, nothing (no flash of «Iniciar sesión»). */}
          {!checking &&
            (user ? (
              <UserMenu user={user} onLogout={onLogout} />
            ) : (
              <button
                type="button"
                onClick={onLogin}
                className="flex items-center gap-2 rounded-full bg-primary-600 px-4 py-2 font-display text-xs font-semibold tracking-wider text-white uppercase shadow-lg shadow-primary-600/30 transition-colors hover:bg-primary-500"
              >
                <LogIn className="size-4" aria-hidden="true" />
                Iniciar sesión
              </button>
            ))}
        </nav>
      </div>
    </header>
  );
}
