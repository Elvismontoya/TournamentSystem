import { CalendarClock, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { ApiError } from '../../api/client.ts';
import type { MatchSchedule, ScheduleView } from '../../api/types.ts';
import { Modal } from '../../components/Modal.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Field, Input } from '../../components/ui/form.tsx';
import { scheduleText } from './schedule.ts';

/**
 * A match's day, time and table, as shown on its card: its own, or the one the program
 * (Programación) gives it. The organizer opens a small form to set its own by hand, which wins
 * over the program's; anyone else just reads them.
 */
export function MatchScheduleControl({
  schedule,
  ownSchedule,
  label,
  defaultDate,
  tables,
  readOnly,
  onSave,
}: {
  /** What is shown: its own or the program's. */
  schedule: ScheduleView | null;
  /** Set on this match by hand (what the form edits). */
  ownSchedule: MatchSchedule | null;
  /** The match, for the form's title ("Partido #14 · 1-3 del Grupo 2"). */
  label: string;
  /** Day suggested for an unscheduled match (the tournament's first day). */
  defaultDate: string | null;
  /** How many tables the tournament has (the table list goes from 1 to this). */
  tables: number;
  readOnly: boolean;
  onSave: (schedule: MatchSchedule) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const text = scheduleText(schedule);
  const shown = (
    <span className={`text-xs ${text ? 'text-neutral-300' : 'text-neutral-500'}`}>
      {text ?? 'Sin programar'}
    </span>
  );
  if (readOnly) return shown;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setEditing(true);
        }}
        title="Programar día, hora y mesa"
        aria-label={`Programar ${label}: ${text ?? 'sin programar'}`}
        className="flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1 transition-colors hover:border-primary-400/60 hover:bg-primary-500/[0.08]"
      >
        <CalendarClock className="size-3.5 text-secondary-400" aria-hidden="true" />
        {shown}
      </button>
      {editing && (
        <ScheduleModal
          schedule={ownSchedule}
          fromProgram={schedule?.fromProgram ? text : null}
          label={label}
          defaultDate={defaultDate}
          tables={tables}
          onSave={onSave}
          onClose={() => {
            setEditing(false);
          }}
        />
      )}
    </>
  );
}

const selectClass =
  'mt-1 block w-full rounded-xl border border-white/10 bg-neutral-950/60 px-3.5 py-2.5 text-sm text-neutral-100 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30 focus:outline-none';

function ScheduleModal({
  schedule,
  fromProgram,
  label,
  defaultDate,
  tables,
  onSave,
  onClose,
}: {
  schedule: MatchSchedule | null;
  /** What the program gives the match now (shown as a note), or null. */
  fromProgram: string | null;
  label: string;
  defaultDate: string | null;
  tables: number;
  onSave: (schedule: MatchSchedule) => Promise<void>;
  onClose: () => void;
}) {
  const [date, setDate] = useState(schedule?.date ?? defaultDate ?? '');
  const [time, setTime] = useState(schedule?.time ?? '');
  const [table, setTable] = useState(
    schedule?.table === null || !schedule ? '' : String(schedule.table),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = (next: MatchSchedule) => {
    setSaving(true);
    setError(null);
    onSave(next).then(
      () => {
        onClose();
      },
      (failure: unknown) => {
        setSaving(false);
        setError(failure instanceof ApiError ? failure.message : 'No se pudo guardar.');
      },
    );
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Programar partido"
      description={`${label}. Deja vacío lo que aún no sepas.`}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save({
            date: date === '' ? null : date,
            time: time === '' ? null : time,
            table: table === '' ? null : Number(table),
          });
        }}
        className="space-y-5"
      >
        {fromProgram && (
          <p className="rounded-xl border border-primary-400/30 bg-primary-500/10 px-4 py-3 text-sm text-primary-100">
            Según la grilla de Programación: <strong>{fromProgram}</strong>. Lo que guardes aquí
            vale solo para este partido y tiene prioridad sobre la grilla.
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-3">
          <Field id="schedule-date" label="Día">
            <Input
              id="schedule-date"
              type="date"
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
              }}
            />
          </Field>
          <Field id="schedule-time" label="Hora">
            <Input
              id="schedule-time"
              type="time"
              value={time}
              onChange={(event) => {
                setTime(event.target.value);
              }}
            />
          </Field>
          <Field id="schedule-table" label="Mesa">
            <select
              id="schedule-table"
              value={table}
              onChange={(event) => {
                setTable(event.target.value);
              }}
              className={selectClass}
            >
              <option value="">Sin mesa</option>
              {Array.from({ length: tables }, (_, index) => (
                <option key={index} value={String(index + 1)}>
                  Mesa {index + 1}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {error && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
          >
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-3">
          {schedule && (
            <Button
              variant="ghost"
              disabled={saving}
              onClick={() => {
                save({ date: null, time: null, table: null });
              }}
              className="mr-auto"
            >
              {fromProgram === null ? 'Quitar programación' : 'Volver a la de la grilla'}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
