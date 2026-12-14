import { Eraser, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { ProgramDay, ProgramRow } from '../../api/types.ts';
import { SHEET_FILL } from '../print/sheetStyles.ts';
import { clashText, rowKey, type RowClashes } from './clashes.ts';
import { dayTitle, itemLabel, minutesOf, rowMinutes, timeOf, type ProgramEvent } from './events.ts';

// One day of the event's program (every category) as the federation's sheets show it: the
// tables across, the time rows down (each one's start in yellow), each cell with its event's
// color and code ("IM GR40", "IF R64"), and pause rows across every table ("ALMUERZO", "FIN
// DEL DÍA"). The same grid is edited on screen and printed. On screen, any cell can be
// dragged to another table, row or day.

const cell = 'border border-neutral-400 px-1 text-center';

/** Where a cell is: its day, its time row and its table. */
export interface CellPlace {
  dayId: string;
  rowId: string;
  table: number;
}

/** Type of the dragged data (only cells of this grid are dropped). */
const DRAG_TYPE = 'application/x-program-cell';

export interface GridEditing {
  onCell: (row: ProgramRow, table: number) => void;
  /** A cell dragged onto another one (empty: it moves; of the same category: they swap). */
  onMove: (from: CellPlace, to: CellPlace) => void;
  onRowChange: (row: ProgramRow) => void;
  /** Empties a row's tables (it keeps its time). */
  onRowClear: (row: ProgramRow) => void;
  /** Takes out a row with nothing in it (an empty time or a pause). */
  onRowDelete: (row: ProgramRow) => void;
}

/** A time typed in a row: saved when leaving the box. */
function TimeInput({
  value,
  label,
  onChange,
}: {
  value: string;
  label: string;
  onChange: (value: string) => void;
}) {
  return (
    <input
      type="time"
      defaultValue={value}
      aria-label={label}
      onBlur={(event) => {
        if (event.target.value !== value && event.target.value !== '') {
          onChange(event.target.value);
        }
      }}
      className="w-[5.2rem] bg-transparent text-center text-[13px] font-semibold tabular-nums focus:outline-2 focus:outline-primary-500"
    />
  );
}

/** How long a pause lasts, in minutes: saved when leaving the box. */
function MinutesInput({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <label className="flex items-center justify-center gap-0.5">
      <input
        type="number"
        min={5}
        max={480}
        step={5}
        defaultValue={value}
        aria-label="Minutos de la pausa"
        onBlur={(event) => {
          const minutes = Number(event.target.value);
          if (Number.isInteger(minutes) && minutes >= 5 && minutes <= 480 && minutes !== value) {
            onChange(minutes);
          }
        }}
        className="w-12 bg-transparent text-right text-[13px] font-semibold tabular-nums focus:outline-2 focus:outline-primary-500"
      />
      <span className="text-[11px] font-normal">min</span>
    </label>
  );
}

export function ProgramGrid({
  day,
  tables,
  events,
  editing,
  clashes,
}: {
  day: ProgramDay;
  tables: number;
  events: ProgramEvent[];
  /** Left out: a printed (read-only) grid. */
  editing?: GridEditing;
  /** Players in two tables of a row (marked in red, on screen). */
  clashes?: RowClashes;
}) {
  const eventOf = (key: string) => events.find((event) => event.key === key);
  // The cell a drag is over ("rowId|table"), to mark it.
  const [over, setOver] = useState<string | null>(null);
  // In the order they were added: each starts where the previous one ends.
  const rows = day.rows;
  const tableNumbers = Array.from({ length: tables }, (_, index) => index + 1);

  return (
    <table className="w-full min-w-max border-collapse bg-white text-[12px] text-black">
      <thead>
        <tr>
          <th className={`${cell} ${SHEET_FILL} px-2 py-1 font-bold whitespace-nowrap`}>
            {dayTitle(day.date).split(' ').slice(1).join(' ')}
          </th>
          {tableNumbers.map((table) => (
            <th key={table} className={`${cell} min-w-[5.5rem] ${SHEET_FILL} py-1 font-semibold`}>
              Mesa {table}
            </th>
          ))}
          {editing && <th className="w-8" aria-label="Acciones" />}
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 && (
          <tr>
            <td colSpan={tables + 1} className={`${cell} py-6 text-neutral-500`}>
              Agrega la primera ronda del día.
            </td>
          </tr>
        )}
        {rows.map((row, index) => (
          <tr key={row.id} className="h-8">
            {/* Only the day's start is typed; every other time follows from the rows. */}
            <td className={`${cell} w-[4.5rem] ${SHEET_FILL} font-semibold tabular-nums`}>
              {editing && index === 0 ? (
                <TimeInput
                  key={row.start}
                  value={row.start}
                  label="Hora de inicio del día"
                  onChange={(start) => {
                    editing.onRowChange({ ...row, start });
                  }}
                />
              ) : (
                row.start
              )}
            </td>
            {row.pause !== null ? (
              <td colSpan={tables} className={`${cell} bg-[#fff200] font-bold uppercase`}>
                {editing ? (
                  // The pause's text and how long it lasts (the next row starts after it).
                  <span className="flex items-center gap-3">
                    <input
                      type="text"
                      defaultValue={row.pause}
                      aria-label="Texto de la pausa"
                      maxLength={60}
                      onBlur={(event) => {
                        const pause = event.target.value.trim();
                        if (pause !== '' && pause !== row.pause) {
                          editing.onRowChange({ ...row, pause });
                        }
                      }}
                      className="min-w-0 flex-1 bg-transparent text-center font-bold uppercase focus:outline-2 focus:outline-primary-500"
                    />
                    <MinutesInput
                      key={rowMinutes(row)}
                      value={rowMinutes(row)}
                      onChange={(minutes) => {
                        editing.onRowChange({
                          ...row,
                          end: timeOf(minutesOf(row.start) + minutes),
                        });
                      }}
                    />
                  </span>
                ) : (
                  row.pause
                )}
              </td>
            ) : (
              tableNumbers.map((table) => {
                const item = row.cells[String(table)];
                const event = item ? eventOf(item.competition) : undefined;
                const label = item ? itemLabel(item, event) : '';
                // On screen, any cell can be edited, dragged (when it has something) and
                // dropped on, whatever its category.
                const own = editing;
                const key = `${row.id}|${String(table)}`;
                // A player of this cell also plays on another table of the row.
                const clash = item
                  ? clashes?.get(rowKey(day.date, row.start))?.get(table)
                  : undefined;
                const warning = clash ? `Choque: ${clashText(clash)}` : undefined;
                return (
                  <td
                    key={table}
                    style={item ? { backgroundColor: event?.color ?? '#d9d9d9' } : undefined}
                    title={warning}
                    className={`${cell} font-medium whitespace-nowrap ${
                      over === key
                        ? 'outline-2 -outline-offset-2 outline-primary-600'
                        : clash
                          ? 'outline-2 -outline-offset-2 outline-red-600'
                          : ''
                    }`}
                    onDragOver={
                      own
                        ? (dragEvent) => {
                            if (!dragEvent.dataTransfer.types.includes(DRAG_TYPE)) return;
                            dragEvent.preventDefault();
                            dragEvent.dataTransfer.dropEffect = 'move';
                            setOver(key);
                          }
                        : undefined
                    }
                    onDragLeave={() => {
                      setOver((current) => (current === key ? null : current));
                    }}
                    onDrop={
                      own
                        ? (dragEvent) => {
                            dragEvent.preventDefault();
                            setOver(null);
                            try {
                              const from = JSON.parse(
                                dragEvent.dataTransfer.getData(DRAG_TYPE),
                              ) as CellPlace;
                              editing.onMove(from, { dayId: day.id, rowId: row.id, table });
                            } catch {
                              // Not a cell of the grid.
                            }
                          }
                        : undefined
                    }
                  >
                    {own ? (
                      <button
                        type="button"
                        draggable={item !== undefined}
                        onDragStart={(dragEvent) => {
                          const from: CellPlace = { dayId: day.id, rowId: row.id, table };
                          dragEvent.dataTransfer.setData(DRAG_TYPE, JSON.stringify(from));
                          dragEvent.dataTransfer.effectAllowed = 'move';
                        }}
                        onDragEnd={() => {
                          setOver(null);
                        }}
                        onClick={() => {
                          editing.onCell(row, table);
                        }}
                        aria-label={`${row.start}, mesa ${String(table)}: ${label || 'vacía'}${warning ? `. ${warning}` : ''}`}
                        title={
                          warning ??
                          (item ? 'Toca para cambiarla o arrástrala a otra mesa' : undefined)
                        }
                        className={`block h-full min-h-7 w-full px-1 ${
                          item
                            ? 'cursor-grab hover:brightness-95 active:cursor-grabbing'
                            : 'text-neutral-300 hover:bg-primary-50 hover:text-primary-600'
                        }`}
                      >
                        {clash && (
                          <span className="mr-1 font-bold text-red-700" aria-hidden="true">
                            ⚠
                          </span>
                        )}
                        {label || '+'}
                      </button>
                    ) : (
                      <span>{label}</span>
                    )}
                  </td>
                );
              })
            )}
            {editing && (
              <td className="px-1">
                {/* A row with cells is emptied (it keeps its time); an empty one or a pause,
                    with nothing to lose, can go. */}
                {Object.keys(row.cells).length > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      editing.onRowClear(row);
                    }}
                    aria-label={`Vaciar la fila de las ${row.start}`}
                    title={`Vaciar la fila de las ${row.start}`}
                    className="grid size-7 place-items-center rounded-full text-neutral-400 hover:bg-amber-100 hover:text-amber-700"
                  >
                    <Eraser className="size-3.5" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      editing.onRowDelete(row);
                    }}
                    aria-label={`Quitar la fila de las ${row.start} (está vacía)`}
                    title={`Quitar la fila de las ${row.start} (está vacía)`}
                    className="grid size-7 place-items-center rounded-full text-neutral-400 hover:bg-red-100 hover:text-red-600"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                )}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
