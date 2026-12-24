import { Check, Mail, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { authApi, canOrganize, type User } from '../../api/auth.ts';
import { Modal } from '../../components/Modal.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { buttonClass } from '../../components/ui/buttonStyles.ts';
import { useAuth } from '../../features/auth/authContext.ts';
import { isPending, LEGAL_OWNER, SITE_NAME } from '../../constants/legal.ts';

// «Crear torneo» from an account without an active subscription (a «visor»): the plans. The
// payment gateway isn't built yet, so the subscription is activated by hand by the platform's
// superuser; this says how to ask for it. Opening it asks the server again for the account: if
// it was activated meanwhile, the wizard opens instead.

type PaidPlan = 'mensual' | 'anual';

const PLANS: { plan: PaidPlan; title: string; text: string }[] = [
  { plan: 'mensual', title: 'Mensual', text: 'Se renueva cada mes. Ideal para un torneo puntual.' },
  { plan: 'anual', title: 'Anual', text: 'Un año completo para toda tu temporada de torneos.' },
];

const INCLUDED = [
  'Crea y administra tus torneos',
  'Inscripciones, grupos, llaves y programación',
  'Portal público de resultados con QR',
  'Transmisión en vivo con marcador y overlay',
];

export function SubscriptionModal({
  open,
  user,
  onClose,
  onActivated,
}: {
  open: boolean;
  user: User;
  onClose: () => void;
  /** The account turned out to be subscribed already (activated meanwhile), as it is now. */
  onActivated: (user: User) => void;
}) {
  const { updateUser } = useAuth();
  const [plan, setPlan] = useState<PaidPlan>('mensual');
  const [checking, setChecking] = useState(false);
  const contact = isPending(LEGAL_OWNER.email) ? null : LEGAL_OWNER.email;

  const refresh = async () => {
    setChecking(true);
    try {
      const found = await authApi.me();
      updateUser(found);
      if (canOrganize(found)) onActivated(found);
    } catch {
      // No server, or the session ended: the modal stays as it is.
    } finally {
      setChecking(false);
    }
  };

  // Each time it opens: maybe the superuser activated it since the page loaded.
  useEffect(() => {
    if (!open) return;
    let active = true;
    authApi.me().then(
      (found) => {
        if (!active) return;
        updateUser(found);
        if (canOrganize(found)) onActivated(found);
      },
      () => {
        // Nothing to do: the plans stay.
      },
    );
    return () => {
      active = false;
    };
    // Only on opening: the callbacks change on every render of the layout.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const chosen = PLANS.find((item) => item.plan === plan) ?? PLANS[0];
  const subject = `Activar suscripción ${chosen.title.toLowerCase()} – ${SITE_NAME}`;
  const mailBody = `Hola, quiero activar la suscripción ${chosen.title.toLowerCase()} para la cuenta ${user.email}.`;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Activa tu suscripción"
      description="Tu cuenta es de visor: ves resultados y llevas las transmisiones que te compartan. Para crear y administrar torneos necesitas una suscripción activa."
    >
      <fieldset>
        <legend className="sr-only">Plan</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {PLANS.map((item) => {
            const selected = item.plan === plan;
            return (
              <label
                key={item.plan}
                className={`relative flex cursor-pointer flex-col gap-1.5 rounded-2xl border p-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary-400 ${
                  selected
                    ? 'border-primary-400/70 bg-primary-500/[0.1]'
                    : 'border-white/10 bg-white/[0.02] hover:border-primary-400/50 hover:bg-primary-500/[0.05]'
                }`}
              >
                <input
                  type="radio"
                  name="plan"
                  value={item.plan}
                  checked={selected}
                  onChange={() => {
                    setPlan(item.plan);
                  }}
                  className="sr-only"
                />
                <span className="flex items-center justify-between gap-2">
                  <span className="font-display text-base font-semibold text-white">
                    {item.title}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`grid size-5 place-items-center rounded-full border transition-colors ${
                      selected ? 'border-primary-400 bg-primary-500 text-white' : 'border-white/20'
                    }`}
                  >
                    {selected && <Check className="size-3" />}
                  </span>
                </span>
                <span className="text-sm text-neutral-400">{item.text}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <ul className="mt-5 grid gap-2 text-sm text-neutral-300 sm:grid-cols-2">
        {INCLUDED.map((line) => (
          <li key={line} className="flex items-start gap-2">
            <Check className="mt-0.5 size-4 shrink-0 text-secondary-400" aria-hidden="true" />
            {line}
          </li>
        ))}
      </ul>

      <div className="mt-6 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4 text-sm leading-relaxed text-neutral-300">
        <p className="font-display font-medium text-white">El pago en línea llega pronto</p>
        <p className="mt-1">
          Mientras tanto activamos tu suscripción a mano.{' '}
          {contact ? (
            <>
              Escríbenos a <span className="text-white">{contact}</span> desde el correo de tu
              cuenta (<span className="text-white">{user.email}</span>) e indica el plan.
            </>
          ) : (
            <>
              Pide la activación al equipo de {SITE_NAME} con el correo de tu cuenta:{' '}
              <span className="text-white">{user.email}</span>.
            </>
          )}
        </p>
      </div>

      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={onClose}>
          Cerrar
        </Button>
        <Button variant="outlined" onClick={() => void refresh()} disabled={checking}>
          <RefreshCw
            className={`size-4 ${checking ? 'animate-spin motion-reduce:animate-none' : ''}`}
            aria-hidden="true"
          />
          Ya me la activaron
        </Button>
        {contact && (
          <a
            href={`mailto:${contact}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(mailBody)}`}
            className={buttonClass('primary')}
          >
            <Mail className="size-4" aria-hidden="true" />
            Pedir activación
          </a>
        )}
      </div>
    </Modal>
  );
}
