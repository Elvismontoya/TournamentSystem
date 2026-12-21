import { LogIn, RadioTower, TriangleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { ApiError } from '../../api/client.ts';
import { broadcastApi } from '../../api/broadcast.ts';
import { useToast } from '../../components/toast/toastContext.ts';
import { Button } from '../../components/ui/Button.tsx';
import { ButtonLink } from '../../components/ui/ButtonLink.tsx';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import { Loader } from '../../components/ui/Loader.tsx';
import { useAuth } from '../../features/auth/authContext.ts';
import type { AppLayoutContext } from '../../layouts/AppLayout.tsx';

/**
 * The broadcast link an organizer shares: opened with an account, it joins the tournament's
 * broadcast (its live scoreboards) and goes there. Without a session, it asks to log in first.
 */
export function JoinBroadcastPage() {
  const { user, checking } = useAuth();
  const { openLogin } = useOutletContext<AppLayoutContext>();

  if (checking) return <Loader label="Comprobando la sesión…" className="page-container py-20" />;
  if (!user) {
    return (
      <div className="page-container py-10 sm:py-16">
        <EmptyState
          icon={RadioTower}
          title="Te invitaron a una transmisión"
          text="Inicia sesión (o crea tu cuenta) para llevar los marcadores en vivo de este torneo."
        >
          <Button onClick={openLogin}>
            <LogIn className="size-4" aria-hidden="true" />
            Iniciar sesión
          </Button>
        </EmptyState>
      </div>
    );
  }
  return <Joining key={user.id} />;
}

function Joining() {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    broadcastApi.join(code).then(
      ({ slug, name }) => {
        if (!active) return;
        toast.success('Te uniste a la transmisión', name);
        void navigate(`/transmision/${encodeURIComponent(slug)}`, { replace: true });
      },
      (failure: unknown) => {
        if (active) {
          setError(failure instanceof ApiError ? failure.message : 'No se pudo unir.');
        }
      },
    );
    return () => {
      active = false;
    };
  }, [code, navigate, toast]);

  if (!error)
    return <Loader label="Uniéndote a la transmisión…" className="page-container py-20" />;
  return (
    <div className="page-container py-10 sm:py-16">
      <EmptyState icon={TriangleAlert} title="No se pudo unir" text={error} photo={false}>
        <ButtonLink to="/transmisiones" variant="outlined">
          Ir a mis transmisiones
        </ButtonLink>
      </EmptyState>
    </div>
  );
}
