import { LogIn, Plus, Trophy } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { PUBLIC_HOME } from '../../api/public.ts';
import { BackButton } from '../../components/ui/BackButton.tsx';
import { useToast } from '../../components/toast/toastContext.ts';
import { useAuth } from '../auth/authContext.ts';
import { UserMenu } from '../../layouts/UserMenu.tsx';

/** The site's home page opening its login or its creation wizard (AppLayout reads `accion`). */
const SIGN_IN = { pathname: '/', search: '?accion=entrar' };
const CREATE = { pathname: '/', search: '?accion=crear' };

/**
 * The public pages' own navbar: the site's mark and «Resultados» (the list of every public
 * tournament), and on the right the way into the site, to keep it in mind while looking at
 * results: without a session «Iniciar sesión» and «Crea tu torneo», with one «Crear torneo» and
 * the account's menu. Both open on the site's home page (login or wizard), so these pages don't
 * carry the wizard. Nothing else of the site (its sections, «Mis torneos»). `fallback`: a
 * «Volver» first (to the page the person came from, or there).
 */
export function PortalTopBar({ fallback }: { fallback?: string }) {
  const { user, checking, logout } = useAuth();
  const toast = useToast();
  const { pathname } = useLocation();
  const onList = pathname.replace(/\/$/, '') === PUBLIC_HOME;
  return (
    <div className="mx-auto flex h-14 max-w-[90rem] items-center gap-3 px-4 sm:px-6 lg:px-10">
      {fallback && <BackButton fallback={fallback} tone="inverse" className="shrink-0" />}
      <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="Tournament System">
        <span className="grid size-8 place-items-center rounded-xl bg-linear-to-b from-court-blue to-court-deep text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.2)]">
          <Trophy className="size-4" aria-hidden="true" />
        </span>
        <span
          className={`font-display text-[0.9375rem] font-semibold tracking-[-0.02em] text-white ${
            fallback ? 'hidden lg:block' : 'hidden sm:block'
          }`}
        >
          Tournament <span className="text-white/55">System</span>
        </span>
      </Link>
      {/* Where these pages are: the results, with the live dot's orange. */}
      <span aria-hidden="true" className="hidden h-5 w-px shrink-0 bg-white/20 sm:block" />
      {onList ? (
        <span
          aria-current="page"
          className="hidden items-center gap-2 text-sm font-semibold text-white sm:flex"
        >
          <span className="size-1.5 rounded-full bg-court-ball" aria-hidden="true" />
          Resultados
        </span>
      ) : (
        <Link
          to={PUBLIC_HOME}
          viewTransition
          className="hidden items-center gap-2 text-sm font-semibold text-white/80 transition-colors hover:text-white sm:flex"
        >
          <span className="size-1.5 rounded-full bg-court-ball" aria-hidden="true" />
          Resultados
        </Link>
      )}

      {/* While a saved session is being confirmed, nothing (no flash of «Iniciar sesión»). */}
      {!checking && (
        <nav aria-label="Cuenta" className="ml-auto flex shrink-0 items-center gap-2">
          {!user && (
            <Link
              to={SIGN_IN}
              className="flex h-9 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-white ring-1 ring-white/15 transition ring-inset hover:bg-court-blue/15 hover:ring-court-accent/40 active:scale-[0.97]"
            >
              <LogIn className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Iniciar sesión</span>
              <span className="sm:hidden">Entrar</span>
            </Link>
          )}
          <Link
            to={CREATE}
            className="flex h-9 items-center gap-2 rounded-xl bg-linear-to-b from-court-blue to-court-deep px-3 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.2),0_6px_18px_-6px_rgb(47_91_255/0.6)] transition hover:brightness-110 active:scale-[0.97] sm:px-3.5"
          >
            <Plus className="size-4" aria-hidden="true" />
            {user ? (
              <span className="sr-only sm:not-sr-only">Crear torneo</span>
            ) : (
              <>
                <span className="hidden sm:inline">Crea tu torneo</span>
                <span className="sm:hidden">Crear</span>
              </>
            )}
          </Link>
          {user && (
            <UserMenu
              user={user}
              onLogout={() => {
                // Here it only ends the session: these pages stay open, as they are public.
                void logout().then(() => {
                  toast.info('Sesión cerrada', 'Puedes seguir viendo los resultados.');
                });
              }}
            />
          )}
        </nav>
      )}
    </div>
  );
}
