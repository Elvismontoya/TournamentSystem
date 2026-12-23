import { LogOut, RadioTower, ShieldCheck, User, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { User as Account } from '../api/auth.ts';
import { initials } from '../features/auth/initials.ts';
import { ROLE_LABEL } from '../features/auth/roles.ts';

interface UserMenuProps {
  user: Account;
  onLogout: () => void;
}

interface MenuItem {
  label: string;
  icon: LucideIcon;
  /** Not built yet: shown, but can't be chosen. */
  soon?: boolean;
  onSelect?: () => void;
  danger?: boolean;
}

/**
 * Account menu: a round profile picture in the navbar that opens Mi perfil (the account's
 * name, password, sessions and subscription), Mis transmisiones, the superuser's panel (only
 * for the superuser) and Cerrar sesión. Its head says the account's role. Closes on Escape, on
 * a click outside, or after choosing.
 */
export function UserMenu({ user, onLogout }: UserMenuProps) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const items: MenuItem[] = [
    {
      label: 'Mi perfil',
      icon: User,
      onSelect: () => {
        void navigate('/perfil');
      },
    },
    {
      // The tournaments shared with this account to run their live scoreboards.
      label: 'Mis transmisiones',
      icon: RadioTower,
      onSelect: () => {
        void navigate('/transmisiones');
      },
    },
    ...(user.role === 'superusuario'
      ? [
          {
            // Every account and tournament, and the subscriptions activated by hand.
            label: 'Administración',
            icon: ShieldCheck,
            onSelect: () => {
              void navigate('/admin');
            },
          },
        ]
      : []),
    { label: 'Cerrar sesión', icon: LogOut, onSelect: onLogout, danger: true },
  ];

  return (
    <div ref={container} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Menú de la cuenta de ${user.name}`}
        onClick={() => {
          setOpen((value) => !value);
        }}
        className="grid size-8 place-items-center rounded-full bg-neutral-800 font-display text-xs font-semibold text-neutral-100 ring-1 ring-white/[0.12] transition-colors hover:bg-neutral-700 focus-visible:ring-2 focus-visible:ring-primary-400 focus-visible:outline-none"
      >
        {/* The account's initials (no profile pictures yet). */}
        {initials(user.name)}
      </button>

      {/* Always here, hidden when closed: it grows from the button and goes back into it. */}
      <div
        role="menu"
        aria-label="Cuenta"
        data-closed={open ? undefined : ''}
        className="popover-surface absolute right-0 z-30 mt-2 w-56 origin-top-right overflow-hidden rounded-2xl border border-white/10 bg-neutral-900/95 p-1 shadow-[0_16px_40px_-8px_rgb(0_0_0/0.65)] backdrop-blur-xl"
      >
        <div className="mb-1 border-b border-white/[0.07] px-3 pt-2 pb-2.5">
          <p className="truncate font-display text-sm font-medium text-white">{user.name}</p>
          <p className="truncate text-xs text-neutral-500">{user.email}</p>
          <p className="mt-1.5 inline-flex h-5 items-center rounded-md bg-primary-500/[0.12] px-1.5 font-display text-[11px] font-medium text-primary-200 ring-1 ring-primary-400/25 ring-inset">
            {ROLE_LABEL[user.role]}
          </p>
        </div>
        {items.map(({ label, icon: Icon, soon, onSelect, danger }) => (
          <button
            key={label}
            type="button"
            role="menuitem"
            disabled={soon}
            onClick={() => {
              setOpen(false);
              onSelect?.();
            }}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors disabled:cursor-not-allowed ${
              danger
                ? 'text-red-300 hover:bg-red-500/10'
                : 'text-neutral-200 hover:bg-neutral-800 disabled:text-neutral-500 disabled:hover:bg-transparent'
            }`}
          >
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            <span className="flex-1">{label}</span>
            {soon && <span className="text-[11px] text-neutral-500">Próximamente</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
