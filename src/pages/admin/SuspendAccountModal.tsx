import { Ban, CalendarClock, History } from 'lucide-react';
import { useEffect, useState, type SyntheticEvent } from 'react';
import { adminApi, type AdminAccount, type SuspensionRecord } from '../../api/admin.ts';
import { ApiError } from '../../api/client.ts';
import { Modal } from '../../components/Modal.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Field, Input, Textarea } from '../../components/ui/form.tsx';
import { dateText, suspensionLabel } from '../../features/auth/roles.ts';

// Suspending an account from the superuser's panel: until a day (its last day, in Colombia) or
// blocked until lifted by hand, with a reason the account is shown when it tries to log in. Its
// sessions close at once and its tournaments go out of sight meanwhile; its subscription keeps
// running. The account's earlier suspensions are listed below.

type Length = 'until' | 'blocked';

/** Today in Colombia (YYYY-MM-DD): the earliest last day of a suspension. */
const colombiaToday = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());

/** A week from today in Colombia: the default last day. */
function inAWeek(): string {
  const [year, month, day] = colombiaToday().split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + 7)).toISOString().slice(0, 10);
}

function HistoryList({ records }: { records: SuspensionRecord[] }) {
  if (records.length === 0) {
    return <p className="text-sm text-neutral-500">No ha tenido suspensiones.</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {records.map((record) => (
        <li
          key={record.since}
          className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2.5 text-sm"
        >
          <p className="font-medium text-neutral-100">
            {suspensionLabel(record)}
            {record.active && <span className="ml-2 text-tertiary-300">(activa)</span>}
          </p>
          <p className="mt-0.5 text-neutral-400">{record.reason}</p>
          <p className="mt-1 text-xs text-neutral-500">
            Desde el {dateText(record.since)}
            {record.by && ` por ${record.by}`}
            {record.lifted &&
              ` · Levantada el ${dateText(record.lifted)}${record.liftedBy ? ` por ${record.liftedBy}` : ''}`}
          </p>
        </li>
      ))}
    </ul>
  );
}

export function SuspendAccountModal({
  open,
  account,
  onClose,
  onSuspended,
}: {
  open: boolean;
  account: AdminAccount;
  onClose: () => void;
  onSuspended: (account: AdminAccount) => void;
}) {
  const [length, setLength] = useState<Length>('until');
  const [lastDay, setLastDay] = useState(inAWeek);
  const [reason, setReason] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<SuspensionRecord[] | null>(null);

  // Its earlier suspensions, each time it opens.
  useEffect(() => {
    if (!open) return;
    let active = true;
    adminApi.suspensions(account.id).then(
      (records) => {
        if (active) setHistory(records);
      },
      () => {
        if (active) setHistory([]);
      },
    );
    return () => {
      active = false;
    };
  }, [open, account.id]);

  const close = () => {
    setError(null);
    setReason('');
    setHistory(null);
    onClose();
  };

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setError(null);
    adminApi.suspend(account.id, length === 'blocked' ? null : lastDay, reason).then(
      (changed) => {
        setSending(false);
        setReason('');
        setHistory(null);
        onSuspended(changed);
      },
      (failure: unknown) => {
        setSending(false);
        setError(failure instanceof ApiError ? failure.message : 'No se pudo suspender la cuenta.');
      },
    );
  };

  const options: { value: Length; title: string; text: string; icon: typeof Ban }[] = [
    {
      value: 'until',
      title: 'Hasta una fecha',
      text: 'Se levanta sola al terminar ese día.',
      icon: CalendarClock,
    },
    {
      value: 'blocked',
      title: 'Bloquear',
      text: 'Sin fecha: hasta que la reactives.',
      icon: Ban,
    },
  ];

  return (
    <Modal
      open={open}
      onClose={close}
      title={`Suspender a ${account.name}`}
      description="Se cierran sus sesiones y no podrá entrar. Sus torneos dejan de verse (página pública, transmisión y árbitros) mientras dure. Su suscripción sigue corriendo."
    >
      <form onSubmit={submit} className="space-y-5">
        <fieldset>
          <legend className="sr-only">Duración</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {options.map(({ value, title, text, icon: Icon }) => {
              const selected = value === length;
              return (
                <label
                  key={value}
                  className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary-400 ${
                    selected
                      ? 'border-primary-400/70 bg-primary-500/[0.1]'
                      : 'border-white/10 bg-white/[0.02] hover:border-primary-400/50 hover:bg-primary-500/[0.05]'
                  }`}
                >
                  <input
                    type="radio"
                    name="length"
                    value={value}
                    checked={selected}
                    onChange={() => {
                      setLength(value);
                    }}
                    className="sr-only"
                  />
                  <Icon className="mt-0.5 size-5 shrink-0 text-primary-300" aria-hidden="true" />
                  <span>
                    <span className="block font-display font-semibold text-white">{title}</span>
                    <span className="mt-0.5 block text-sm text-neutral-400">{text}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {length === 'until' && (
          <Field id="suspend-until" label="Último día de la suspensión" required>
            <Input
              id="suspend-until"
              type="date"
              required
              min={colombiaToday()}
              value={lastDay}
              onChange={(event) => {
                setLastDay(event.target.value);
              }}
            />
          </Field>
        )}

        <Field
          id="suspend-reason"
          label="Motivo"
          required
          hint="Se le muestra a la persona cuando intenta entrar."
        >
          <Textarea
            id="suspend-reason"
            required
            minLength={3}
            maxLength={500}
            rows={3}
            placeholder="Ej.: uso indebido de la plataforma"
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
            }}
          />
        </Field>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
          >
            {error}
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" variant="danger" disabled={sending}>
            <Ban className="size-4" aria-hidden="true" />
            {sending ? 'Guardando…' : length === 'blocked' ? 'Bloquear cuenta' : 'Suspender cuenta'}
          </Button>
        </div>
      </form>

      <section
        aria-label="Suspensiones anteriores"
        className="mt-6 border-t border-white/[0.07] pt-5"
      >
        <h3 className="mb-3 flex items-center gap-2 font-display text-sm font-semibold text-neutral-200">
          <History className="size-4" aria-hidden="true" />
          Historial
        </h3>
        {history === null ? (
          <p className="text-sm text-neutral-500">Cargando…</p>
        ) : (
          <HistoryList records={history} />
        )}
      </section>
    </Modal>
  );
}
