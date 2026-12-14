import { CalendarPlus, Clock, Coffee, Eraser, Printer, Trash2, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useOutletContext, useParams } from 'react-router-dom';
import {
  TEAM_MODALITY,
  type Program,
  type ProgramDay,
  type ProgramItem,
  type ProgramRow,
} from '../../api/types.ts';
import { Modal } from '../../components/Modal.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { toolButtonClass } from '../../components/ui/buttonStyles.ts';
import { ButtonLink } from '../../components/ui/ButtonLink.tsx';
import { Card } from '../../components/ui/Card.tsx';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import { SectionHeader } from '../../components/ui/SectionHeader.tsx';
import { useToast } from '../../components/toast/toastContext.ts';
import { ApiError } from '../../api/client.ts';
import { printInPage, printUrl } from '../../features/print/printing.ts';
import { CellModal } from '../../features/program/CellModal.tsx';
import { programClashes, type ClashEntry } from '../../features/program/clashes.ts';
import {
  dayTitle,
  isProgrammable,
  itemLabel,
  minutesOf,
  placeItems,
  placeTurns,
  turnQueue,
  type Placement,
  roundKey,
  PAUSE_MINUTES,
  programEvents,
  retimeDay,
  roundName,
  rowOrders,
  stageLimits,
  timeOf,
  withoutMissing,
  type ProgramEvent,
} from '../../features/program/events.ts';
import { ProgramGrid, type CellPlace } from '../../features/program/ProgramGrid.tsx';
import type { Tournament } from '../../features/tournament/useTournament.ts';

// Programación: the event's program, as the federation's sheets. A grid per day with the
// tables across and time rows down, shared by every category (a row can mix them); each cell
// holds a whole group, a match of a group or a match of a knockout round. Each category places
// its own cells from its page, once its groups are drawn. The matches take their day, time and table from it
// (a match can still be set apart by hand from its card).

const newId = () => crypto.randomUUID().slice(0, 8);

/** The next day after the program's last one (or the tournament's first day). */
function nextDate(program: Program, startDate: string | null): string {
  const last = program.days
    .map((day) => day.date)
    .toSorted()
    .at(-1);
  if (!last) return startDate ?? new Date().toISOString().slice(0, 10);
  const date = new Date(`${last}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

/**
 * A new row after the day's last one (8:00 for the first). Its times are worked out on saving
 * (retimeDay): it starts where the last one ends.
 */
function nextRow(day: ProgramDay, pause: string | null): ProgramRow {
  const start = day.rows.at(-1)?.end ?? '08:00';
  return {
    id: newId(),
    start,
    end: pause ? timeOf(minutesOf(start) + PAUSE_MINUTES) : null,
    pause,
    cells: {},
  };
}

/**
 * Lengths of a match, of a whole group and (with Equipos) of an encounter: saved when leaving
 * each box.
 */
function Durations({
  minutes,
  teams,
  onChange,
}: {
  minutes: Program['minutes'];
  /** The tournament plays Equipos: the encounter's length too. */
  teams: boolean;
  onChange: (minutes: Program['minutes']) => void;
}) {
  const box = (key: keyof Program['minutes'], label: string, hint: string) => (
    <label className="flex flex-col gap-1">
      <span className="text-sm font-medium text-neutral-300">{label}</span>
      <span className="flex items-center gap-2">
        <input
          key={minutes[key]}
          type="number"
          min={5}
          max={480}
          step={5}
          defaultValue={minutes[key]}
          onBlur={(event) => {
            const value = Number(event.target.value);
            if (Number.isInteger(value) && value >= 5 && value <= 480 && value !== minutes[key]) {
              onChange({ ...minutes, [key]: value });
            }
          }}
          className="h-10 w-24 rounded-xl border border-white/10 bg-neutral-950/60 px-3 text-sm text-neutral-100 tabular-nums focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30 focus:outline-none"
        />
        <span className="text-sm text-neutral-400">minutos</span>
      </span>
      <span className="text-xs text-neutral-500">{hint}</span>
    </label>
  );
  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h3 className="font-semibold">Duración de cada ronda</h3>
        <p className="text-sm text-neutral-400">
          Solo escribes la hora de inicio de cada día: cada ronda empieza cuando termina la
          anterior.
        </p>
      </div>
      <div className="flex flex-wrap gap-8">
        {box('match', 'Partidos', 'Ronda con partidos sueltos de grupo o de llaves.')}
        {box('group', 'Grupo completo', 'Ronda en la que alguna mesa juega un grupo entero.')}
        {teams &&
          box(
            'encounter',
            'Encuentros de equipos',
            'Ronda con un encuentro de equipos (de grupo o de llaves).',
          )}
      </div>
    </Card>
  );
}

/** The competition's code typed by the organizer: saved when leaving the box. */
function EventCode({
  event,
  others,
  placed,
  onCode,
}: {
  event: ProgramEvent;
  /** Other categories already in the grid (their legend). */
  others: ProgramEvent[];
  /** Groups already placed whole. */
  placed: number;
  onCode: (code: string) => void;
}) {
  return (
    <Card className="flex flex-wrap items-center gap-4">
      <span
        className="size-10 shrink-0 rounded-xl border border-black/20"
        style={{ backgroundColor: event.color }}
        aria-hidden="true"
      />
      <label className="flex flex-col">
        <span className="text-xs text-neutral-400">Código en las celdas</span>
        <input
          key={event.key}
          type="text"
          maxLength={8}
          defaultValue={event.code === event.defaultCode ? '' : event.code}
          placeholder={event.defaultCode}
          aria-label={`Código de ${event.key}`}
          onBlur={(change) => {
            onCode(change.target.value.trim());
          }}
          className="w-28 bg-transparent font-display text-lg font-bold text-white uppercase placeholder:text-neutral-500"
        />
      </label>
      <p className="text-sm text-neutral-400">
        Escribe el tuyo o deja el sugerido.{' '}
        <span className="text-neutral-300 tabular-nums">
          {event.direct
            ? event.playable
              ? `Sin grupos: se programan las rondas de su llave de ${String(event.rounds.at(0) ?? 2)}.`
              : 'Sin grupos: se programa al tener 2 parejas (con una sola, esa es la campeona).'
            : event.modality === TEAM_MODALITY
              ? 'Sus grupos se programan encuentro por encuentro (cada uno dura lo de un encuentro).'
              : `${String(placed)} de ${String(event.groups ?? 0)} grupos programados completos.`}
        </span>
      </p>
      {others.length > 0 && (
        <ul className="flex basis-full flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-400">
          <li>También en la grilla:</li>
          {others.map((other) => (
            <li key={other.key} className="flex items-center gap-1.5">
              <span
                className="inline-block size-3 rounded-sm border border-black/20"
                style={{ backgroundColor: other.color }}
                aria-hidden="true"
              />
              <b className="text-neutral-200">{other.code}</b> {other.key}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Clashes shown before this many lines are folded into "y N más". */
const CLASHES_SHOWN = 6;

/** Players programmed in two tables at the same time: a warning above the grids. */
function ClashList({ clashes }: { clashes: ClashEntry[] }) {
  if (clashes.length === 0) return null;
  const hidden = clashes.length - CLASHES_SHOWN;
  return (
    <section
      role="alert"
      className="flex flex-col gap-2 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-100"
    >
      <p className="flex items-center gap-2 font-semibold">
        <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
        {clashes.length === 1
          ? 'Un jugador juega en dos mesas a la vez'
          : `${String(clashes.length)} veces un jugador juega en dos mesas a la vez`}
        <span className="font-normal text-red-200/80">(marcadas en rojo en la grilla)</span>
      </p>
      <ul className="flex flex-col gap-1 text-xs text-red-100/90">
        {clashes.slice(0, CLASHES_SHOWN).map(({ date, time, player, seats }) => (
          <li key={`${date}|${time}|${player.id}`}>
            <span className="font-semibold">
              {dayTitle(date).toLocaleLowerCase('es')} · {time} · {player.name}:
            </span>{' '}
            {seats.map((seat) => `mesa ${String(seat.table)} (${seat.where})`).join(', ')}
          </li>
        ))}
      </ul>
      {hidden > 0 && <p className="text-xs text-red-200/80">Y {hidden} más.</p>}
    </section>
  );
}

interface EditingCell {
  dayId: string;
  rowId: string;
  table: number;
}

export function ProgramPage() {
  const { data, view, canEdit, saveProgram } = useOutletContext<Tournament>();
  const { slug = '' } = useParams();
  const toast = useToast();
  const [editing, setEditing] = useState<EditingCell | null>(null);
  // Emptying a row, taking one out or deleting a day with something in it asks first.
  const [confirming, setConfirming] = useState<
    | { kind: 'clear'; dayId: string; row: ProgramRow }
    | { kind: 'remove'; dayId: string; row: ProgramRow }
    | { kind: 'day'; day: ProgramDay }
    | null
  >(null);
  const { settings } = data;
  // One grid for the whole event (a row can have several categories): any cell can take any
  // category with its groups drawn (the chosen one above comes first).
  const competition = view.category;
  const { program } = data;
  const allEvents = programEvents(data);
  // Equipos: their rows last an encounter's length.
  const teamCompetitions = new Set(
    allEvents.filter((entry) => entry.modality === TEAM_MODALITY).map((entry) => entry.key),
  );
  // Players in two tables of the same row (a warning: nothing is blocked).
  const clashes = programClashes(data);
  const event = allEvents.find((entry) => entry.key === competition);
  const tables = settings.tables;
  const used = new Set(
    program.days.flatMap((day) =>
      day.rows.flatMap((row) => Object.values(row.cells).map((item) => item?.competition)),
    ),
  );
  const others = allEvents.filter((entry) => entry.key !== competition && used.has(entry.key));

  // Groups (whole), group matches (on their own) and cells of each knockout round already in
  // the program, by competition.
  const placedGroups = new Map<string, Set<number>>();
  const placedMatches = new Map<string, Set<string>>();
  const placedRounds = new Map<string, number>();
  for (const day of program.days) {
    for (const row of day.rows) {
      for (const item of Object.values(row.cells)) {
        if (item?.kind === 'round') {
          const key = roundKey(item.competition, item.players, item.thirdPlace === true);
          placedRounds.set(key, (placedRounds.get(key) ?? 0) + 1);
        } else if (item?.kind === 'group') {
          const groups = placedGroups.get(item.competition) ?? new Set<number>();
          groups.add(item.groupIndex);
          placedGroups.set(item.competition, groups);
        } else if (item?.kind === 'match') {
          const matches = placedMatches.get(item.competition) ?? new Set<string>();
          matches.add(`${String(item.groupIndex)}-${String(item.matchIndex)}`);
          placedMatches.set(item.competition, matches);
        }
      }
    }
  }

  // Every change saves the whole program, with each day's times worked out again (and without
  // cells a new draw left out).
  const save = (next: Partial<Program>, code = data.eventCodes[competition] ?? null) => {
    const minutes = next.minutes ?? program.minutes;
    const days = (next.days ?? program.days).map((day) =>
      retimeDay(withoutMissing(day, allEvents), minutes, teamCompetitions),
    );
    saveProgram({ days, minutes }, code).catch((error: unknown) => {
      toast.error(
        'No se pudo guardar la programación',
        error instanceof ApiError ? error.message : undefined,
      );
    });
  };
  const changeDay = (dayId: string, change: (day: ProgramDay) => ProgramDay) => {
    save({ days: program.days.map((day) => (day.id === dayId ? change(day) : day)) });
  };
  const changeRow = (dayId: string, row: ProgramRow) => {
    changeDay(dayId, (day) => ({
      ...day,
      rows: day.rows.map((candidate) => (candidate.id === row.id ? row : candidate)),
    }));
  };
  const removeDay = (dayId: string) => {
    save({ days: program.days.filter((candidate) => candidate.id !== dayId) });
  };
  // The codes of some cells ("IM GR1, IF R16"), the first few and how many more.
  const cellsText = (rows: ProgramRow[]) => {
    const labels = rows.flatMap((row) =>
      Object.values(row.cells).flatMap((item) =>
        item
          ? [
              itemLabel(
                item,
                allEvents.find((entry) => entry.key === item.competition),
              ),
            ]
          : [],
      ),
    );
    const shown = labels.slice(0, 6).join(', ');
    const more = labels.length - 6;
    return { count: labels.length, text: more > 0 ? `${shown} y ${String(more)} más` : shown };
  };

  // Each category plays in order: its groups before the knockout, and each round after the
  // previous one (in a later row) and before the next. Why an item can't go in a row, or null.
  const orders = rowOrders(program);
  const rowName = (order: number) => {
    for (const day of program.days) {
      for (const row of day.rows) {
        if (orders.get(row.id) === order) {
          return `${row.start} del ${dayTitle(day.date).toLocaleLowerCase('es')}`;
        }
      }
    }
    return '';
  };
  const orderProblem = (item: ProgramItem, rowId: string): string | null => {
    const at = orders.get(rowId);
    if (at === undefined) return null;
    const rounds = allEvents.find((entry) => entry.key === item.competition)?.rounds ?? [];
    const limits = stageLimits(program, item, rounds);
    const what =
      item.kind === 'round' ? `«${roundName(item.players, item.thirdPlace)}»` : 'Los grupos';
    // A round can share the row of the previous round's last match (its free tables), or of
    // the next round's first; groups and knockout never share one.
    const { after, before, shareRows } = limits;
    if (after !== null && (shareRows.after ? at < after : at <= after)) {
      return shareRows.after
        ? `${what} va después de ${limits.afterName}: desde la fila de las ${rowName(after)} (en sus mesas libres) o una posterior.`
        : `${what} va después de ${limits.afterName}: en una fila posterior a la de las ${rowName(after)}.`;
    }
    if (before !== null && (shareRows.before ? at > before : at >= before)) {
      return `${what} va antes de ${limits.beforeName}, que empieza a las ${rowName(before)}.`;
    }
    return null;
  };
  const refuse = (problem: string | null) => {
    if (problem === null) return false;
    toast.error('Fuera de orden', problem);
    return true;
  };

  // A cell dragged onto another: an empty one takes it; a filled one swaps with it. A pause
  // row doesn't take it, nor a row out of its category's order.
  const moveCell = (from: CellPlace, to: CellPlace) => {
    if (from.dayId === to.dayId && from.rowId === to.rowId && from.table === to.table) return;
    const rowAt = (place: CellPlace) =>
      program.days
        .find((day) => day.id === place.dayId)
        ?.rows.find((row) => row.id === place.rowId);
    const source = rowAt(from);
    const target = rowAt(to);
    const moving = source?.cells[String(from.table)];
    const there = target?.cells[String(to.table)];
    if (!source || !target || !moving || target.pause !== null) return;
    if (from.rowId !== to.rowId) {
      if (refuse(orderProblem(moving, to.rowId))) return;
      if (there && refuse(orderProblem(there, from.rowId))) return;
    }
    const withCell = (row: ProgramRow, table: number, item: ProgramItem | undefined) => ({
      ...row,
      cells: Object.fromEntries(
        Object.entries({ ...row.cells, [String(table)]: item }).filter(([, value]) => value),
      ),
    });
    save({
      days: program.days.map((day) => ({
        ...day,
        rows: day.rows.map((row) => {
          let next = row;
          if (day.id === from.dayId && row.id === from.rowId)
            next = withCell(next, from.table, there);
          if (day.id === to.dayId && row.id === to.rowId) next = withCell(next, to.table, moving);
          return next;
        }),
      })),
    });
  };

  const days = program.days.toSorted((a, b) => a.date.localeCompare(b.date));
  const editingDay = editing && program.days.find((day) => day.id === editing.dayId);
  const editingRow = editingDay?.rows.find((row) => row.id === editing?.rowId);

  const text =
    'La grilla es una sola para todo el evento: en una misma ronda pueden jugar varias categorías. Toca una celda y elige la categoría y qué juega: grupos, partidos o rondas de llaves.';
  const programmable = allEvents.filter(isProgrammable);

  // The program is made with the drawn groups (doubles: their pairs): none yet in any category,
  // nothing to place.
  if (!event || programmable.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <SectionHeader title="Programación" text={text} />
        <EmptyState
          icon={CalendarPlus}
          title="Primero sortea los grupos"
          text="La programación se arma con los grupos ya sorteados de cada categoría (en dobles y mixtos, con 2 parejas o más)."
        >
          <ButtonLink to="../grupos" relative="path" variant="soft">
            Ir a grupos
          </ButtonLink>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Stays under the top bar while the grid scrolls (as in Configuración): print and add a
          day are always at hand. On a phone it scrolls away, as the bar of Grupos. */}
      <div className="z-10 -mx-3 -my-3 sm:sticky sm:top-[65px] rounded-2xl bg-canvas/60 px-3 py-3 backdrop-blur-xl">
        {/* As in Grupos, Partidos and Llaves: icon and label. */}
        <SectionHeader title="Programación" text="">
          <div className="flex flex-wrap items-center gap-2">
            {program.days.length > 0 && (
              <button
                type="button"
                title="Imprimir programación"
                onClick={() => {
                  printInPage(printUrl(slug, competition, 'programacion'));
                }}
                className={toolButtonClass}
              >
                <Printer className="size-4" aria-hidden="true" />
                Imprimir programación
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                title="Agregar día"
                onClick={() => {
                  save({
                    days: [
                      ...program.days,
                      { id: newId(), date: nextDate(program, settings.startDate), rows: [] },
                    ],
                  });
                }}
                // Blue: it is the page's main action.
                className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-primary-600 px-4 font-display text-xs font-semibold tracking-wider whitespace-nowrap text-white uppercase shadow-md shadow-primary-600/25 transition-colors hover:bg-primary-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400"
              >
                <CalendarPlus className="size-4" aria-hidden="true" />
                Agregar día
              </button>
            )}
          </div>
        </SectionHeader>
      </div>

      {canEdit && (
        <EventCode
          event={event}
          others={others}
          placed={placedGroups.get(competition)?.size ?? 0}
          onCode={(code) => {
            if (code.toLocaleUpperCase('es') === (data.eventCodes[competition] ?? '')) return;
            // Empty: back to the default code.
            save(program, code === '' ? null : code);
          }}
        />
      )}

      {canEdit && (
        <Durations
          minutes={program.minutes}
          teams={teamCompetitions.size > 0}
          onChange={(minutes) => {
            save({ minutes });
          }}
        />
      )}

      <ClashList clashes={clashes.list} />

      {days.length === 0 && (
        <EmptyState
          icon={CalendarPlus}
          title="Sin programación"
          text="Agrega el primer día del torneo y sus franjas horarias; luego toca cada celda para poner un grupo o una ronda de llaves."
        />
      )}

      {days.map((day) => (
        <section key={day.id} aria-label={dayTitle(day.date)} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="font-poster text-2xl tracking-tight text-white uppercase">
              {dayTitle(day.date)}
            </h3>
            {canEdit && (
              <>
                <input
                  type="date"
                  defaultValue={day.date}
                  aria-label="Fecha del día"
                  onBlur={(event) => {
                    if (event.target.value && event.target.value !== day.date) {
                      changeDay(day.id, (current) => ({ ...current, date: event.target.value }));
                    }
                  }}
                  className="rounded-full border border-white/10 bg-neutral-950/60 px-3 py-1.5 text-sm text-neutral-100"
                />
                <span className="ml-auto flex flex-wrap gap-2">
                  <Button
                    variant="outlined"
                    className="h-9 px-4"
                    onClick={() => {
                      changeDay(day.id, (current) => ({
                        ...current,
                        rows: [...current.rows, nextRow(current, null)],
                      }));
                    }}
                  >
                    <Clock className="size-4" aria-hidden="true" />
                    Agregar ronda
                  </Button>
                  <Button
                    variant="outlined"
                    className="h-9 px-4"
                    onClick={() => {
                      changeDay(day.id, (current) => ({
                        ...current,
                        rows: [...current.rows, nextRow(current, 'DESCANSO')],
                      }));
                    }}
                  >
                    <Coffee className="size-4" aria-hidden="true" />
                    Agregar pausa
                  </Button>
                  <Button
                    variant="ghost"
                    className="h-9 px-3"
                    aria-label={`Quitar ${dayTitle(day.date)}`}
                    title={`Quitar ${dayTitle(day.date)}`}
                    onClick={() => {
                      // A day without rows goes at once: nothing is lost.
                      if (day.rows.length === 0) removeDay(day.id);
                      else setConfirming({ kind: 'day', day });
                    }}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </span>
              </>
            )}
          </div>
          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-white p-2">
            <ProgramGrid
              day={day}
              tables={tables}
              events={allEvents}
              clashes={clashes.byCell}
              editing={
                canEdit
                  ? {
                      onMove: moveCell,
                      onCell: (row, table) => {
                        setEditing({ dayId: day.id, rowId: row.id, table });
                      },
                      onRowChange: (row) => {
                        changeRow(day.id, row);
                      },
                      onRowClear: (row) => {
                        setConfirming({ kind: 'clear', dayId: day.id, row });
                      },
                      onRowDelete: (row) => {
                        setConfirming({ kind: 'remove', dayId: day.id, row });
                      },
                    }
                  : undefined
              }
            />
          </div>
        </section>
      ))}

      {confirming &&
        (() => {
          const close = () => {
            setConfirming(null);
          };
          const clearing = confirming.kind === 'clear';
          const cells = cellsText(
            confirming.kind === 'day' ? confirming.day.rows : [confirming.row],
          );
          const what = `${String(cells.count)} ${cells.count === 1 ? 'celda' : 'celdas'}`;
          let title: string;
          let description: string;
          let action: string;
          if (confirming.kind === 'clear') {
            title = `¿Vaciar la fila de las ${confirming.row.start}?`;
            description = `Se quitan sus ${what} (${cells.text}). La fila queda con su horario.`;
            action = 'Vaciar fila';
          } else if (confirming.kind === 'remove') {
            const { pause, start } = confirming.row;
            title =
              pause === null
                ? `¿Eliminar la fila de las ${start}?`
                : `¿Eliminar la pausa de las ${start}?`;
            description =
              pause === null
                ? 'La fila está vacía: se quita del día sin perder nada programado.'
                : `Se quita la pausa «${pause}» del día.`;
            action = pause === null ? 'Eliminar fila' : 'Eliminar pausa';
          } else {
            action = 'Eliminar día';
            const rows = confirming.day.rows.length;
            title = `¿Eliminar el ${dayTitle(confirming.day.date).toLocaleLowerCase('es')}?`;
            description = `Se borran sus ${String(rows)} ${rows === 1 ? 'fila' : 'filas'}${
              cells.count > 0 ? ` y todo lo programado en ellas: ${what} (${cells.text})` : ''
            }.`;
          }
          return (
            <Modal open onClose={close} title={title} description={description}>
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="outlined" onClick={close}>
                  Cancelar
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    if (confirming.kind === 'clear') {
                      changeRow(confirming.dayId, { ...confirming.row, cells: {} });
                    } else if (confirming.kind === 'remove') {
                      const { row } = confirming;
                      changeDay(confirming.dayId, (current) => ({
                        ...current,
                        rows: current.rows.filter((candidate) => candidate.id !== row.id),
                      }));
                    } else {
                      removeDay(confirming.day.id);
                    }
                    close();
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 font-display text-sm font-medium text-white hover:bg-red-500"
                >
                  {clearing ? (
                    <Eraser className="size-4" aria-hidden="true" />
                  ) : (
                    <Trash2 className="size-4" aria-hidden="true" />
                  )}
                  {action}
                </button>
              </div>
            </Modal>
          );
        })()}

      {editing && editingDay && editingRow && (
        <CellModal
          title={`${dayTitle(editingDay.date)} · ${editingRow.start} · Mesa ${String(editing.table)}`}
          item={editingRow.cells[String(editing.table)]}
          events={programmable}
          defaultCompetition={competition}
          placed={{ groups: placedGroups, matches: placedMatches, rounds: placedRounds }}
          {...(() => {
            // This row's empty tables from the chosen one on ("Solo esta ronda").
            const free = Array.from(
              { length: tables - editing.table + 1 },
              (_, step) => editing.table + step,
            ).filter((table) => table === editing.table || !editingRow.cells[String(table)]);
            return {
              rowFree: free.length,
              rowTables: { first: editing.table, last: free.at(-1) ?? editing.table },
            };
          })()}
          onClose={() => {
            setEditing(null);
          }}
          onSave={(placement: Placement | null) => {
            if (placement === null) {
              // Cleared: the cell goes.
              changeRow(editingDay.id, {
                ...editingRow,
                cells: Object.fromEntries(
                  Object.entries(editingRow.cells).filter(
                    ([table]) => table !== String(editing.table),
                  ),
                ),
              });
            } else {
              // A line: this cell and the next empty ones (what doesn't fit goes on in the next
              // rows, or new ones). A block (every group's matches): rows across the tables.
              const newRow = (current: ProgramDay) => nextRow(current, null);
              const queue =
                placement.kind === 'turns'
                  ? turnQueue(placement.competition, placement.groups)
                  : [];
              const first = placement.kind === 'line' ? placement.items.at(0) : queue.at(0)?.item;
              if (first && refuse(orderProblem(first, editingRow.id))) return;
              changeDay(editingDay.id, (day) =>
                placement.kind === 'line'
                  ? placeItems(day, editingRow.id, editing.table, placement.items, tables, newRow)
                  : placeTurns(day, editingRow.id, editing.table, queue, tables, newRow),
              );
            }
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}
