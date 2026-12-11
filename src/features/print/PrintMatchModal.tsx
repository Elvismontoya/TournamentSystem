import { Printer } from 'lucide-react';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import type { KnockoutMatchView, KnockoutView } from '../../api/types.ts';
import { Modal } from '../../components/Modal.tsx';
import { UntossedNote } from './UntossedNote.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Field, Input } from '../../components/ui/form.tsx';
import {
  entrantSource,
  entrantText,
  matchSheetsPath,
  nextPendingId,
  numberedMatches,
  parseMatchIds,
  printInPage,
  printUrl,
} from './printing.ts';
import type { KnockoutPrintStart } from './printOptions.ts';

/**
 * Prints knockout scoresheets by their match ID (the number on the bracket): one or several
 * ("5, 6" or a range "5-8"), two per sheet.
 */
export function PrintMatchModal({
  competition,
  knockout,
  teams = false,
  start = {},
  onClose,
}: {
  /** Competition key ("Sub 19 · Femenino"). */
  competition: string;
  knockout: KnockoutView;
  /** Equipos: one sheet per encounter (and per page), of the encounter or of the lineups. */
  teams?: boolean;
  /** What comes chosen (from the print button's menu). */
  start?: KnockoutPrintStart;
  onClose: () => void;
}) {
  const { slug = '' } = useParams();
  const matches = numberedMatches(knockout);
  // Equipos: the lineup sheet («inscripción») or the encounter's.
  const [lineups, setLineups] = useState(start.lineups ?? false);
  const perPage = teams ? 1 : 2;
  // Some matches by their ID, or every match of one round (byes aren't played).
  const [all, setAll] = useState(start.all ?? false);
  // Starts on the next match still to play (with both players known), and on its round.
  const [value, setValue] = useState(() => nextPendingId(matches));
  const first = matches.at(0)?.id ?? 0;
  const last = matches.at(-1)?.id ?? 0;

  // The rounds with matches, in order (the 3rd place on its own).
  const roundOf = (match: KnockoutMatchView) =>
    match === knockout.thirdPlace ? 'tercero' : String(match.round);
  const rounds = matches
    .map(({ match }) => ({ key: roundOf(match), name: match.roundName }))
    .filter((round, index, list) => list.findIndex((other) => other.key === round.key) === index);
  const [round, setRound] = useState(() => {
    const next = matches.find((candidate) => String(candidate.id) === nextPendingId(matches));
    return next ? roundOf(next.match) : (rounds.at(0)?.key ?? '');
  });

  const ids = all ? [] : parseMatchIds(value);
  const found = all
    ? matches.filter(({ match }) => roundOf(match) === round)
    : ids.flatMap((id) => matches.filter((candidate) => candidate.id === id));
  const missing = ids.filter((id) => !matches.some((candidate) => candidate.id === id));
  // The encounter's sheet puts the ABC team on the left: it waits for the toss.
  const untossed =
    teams && !lineups
      ? found.filter(({ match }) => match.encounter?.lineup.abc === null).map(({ id }) => id)
      : [];
  const ready = found.length > 0 && missing.length === 0 && untossed.length === 0;

  return (
    <Modal
      open
      onClose={onClose}
      title="Imprimir partido"
      description={
        teams
          ? `${competition}: todos los encuentros de una ronda, o uno o varios por su ID (el número de cada encuentro en las llaves). Se imprime un encuentro por hoja.`
          : `${competition}: todos los partidos de una ronda, o uno o varios por su ID (el número de cada partido en las llaves). Se imprimen 2 planillas por hoja.`
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!ready) return;
          const keys = found.map(({ match }) => `k${String(match.round)}-${String(match.index)}`);
          const path = matchSheetsPath(keys);
          printInPage(printUrl(slug, competition, lineups ? `${path}&planilla=inscripcion` : path));
          onClose();
        }}
        className="space-y-5"
      >
        {teams && (
          <fieldset className="flex flex-wrap gap-x-5 gap-y-2">
            <legend className="mb-2 font-display text-sm font-medium text-neutral-300">
              Planilla
            </legend>
            {[
              { value: true, label: 'Inscripción (alineaciones)' },
              { value: false, label: 'Encuentro (sus 5 partidos)' },
            ].map((option) => (
              <label
                key={option.label}
                className="flex cursor-pointer items-center gap-2.5 text-sm text-neutral-200"
              >
                <input
                  type="radio"
                  name="print-match-sheet"
                  checked={lineups === option.value}
                  onChange={() => {
                    setLineups(option.value);
                  }}
                  className="size-4 accent-primary-500"
                />
                {option.label}
              </label>
            ))}
          </fieldset>
        )}
        <label className="flex w-fit cursor-pointer items-center gap-2.5 text-sm text-neutral-200">
          <input
            type="checkbox"
            checked={all}
            onChange={(event) => {
              setAll(event.target.checked);
            }}
            className="size-4 accent-primary-500"
          />
          Toda una ronda
        </label>

        {all ? (
          <Field
            id="print-match-round"
            label="Ronda"
            hint={
              found.length > 0
                ? `Se imprimen sus ${String(found.length)} ${found.length === 1 ? 'planilla' : 'planillas'} (sin los byes), del #${String(found.at(0)?.id ?? 0)} al #${String(found.at(-1)?.id ?? 0)}, en ${String(Math.ceil(found.length / perPage))} ${Math.ceil(found.length / perPage) === 1 ? 'hoja' : 'hojas'}.`
                : undefined
            }
          >
            <select
              id="print-match-round"
              value={round}
              onChange={(event) => {
                setRound(event.target.value);
              }}
              className="mt-1 block w-full rounded-xl border border-white/10 bg-neutral-950/60 px-3.5 py-2.5 text-sm text-neutral-100 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30 focus:outline-none"
            >
              {rounds.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.name} (
                  {matches.filter(({ match }) => roundOf(match) === option.key).length})
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <>
            <Field
              id="print-match-id"
              label="ID de los partidos"
              required
              hint={`Del ${String(first)} al ${String(last)}. Varios: 5, 6 · rango: ${String(first)}-${String(Math.min(first + 3, last))}.`}
            >
              <Input
                id="print-match-id"
                type="text"
                inputMode="numeric"
                value={value}
                aria-describedby="print-match-id-hint"
                onChange={(event) => {
                  setValue(event.target.value);
                }}
              />
            </Field>

            {missing.length > 0 && (
              <p className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                No hay {missing.length === 1 ? 'ningún partido con el ID' : 'partidos con los ID'}{' '}
                {missing.join(', ')} en estas llaves.
              </p>
            )}
            {found.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {found.map(({ id, match, label }) => (
                  <li key={id} className="rounded-xl border border-neutral-700 px-4 py-3 text-sm">
                    <p className="font-display font-semibold text-white">
                      #{id} · {label}
                    </p>
                    {([0, 1] as const).map((side) => (
                      <p key={side} className="text-neutral-300">
                        {entrantText(
                          match.entrants[side],
                          entrantSource(knockout, match.round, match.index, side),
                        )}
                      </p>
                    ))}
                  </li>
                ))}
              </ul>
            ) : (
              missing.length === 0 && (
                <p className="rounded-xl border border-dashed border-neutral-700 px-4 py-3 text-sm text-neutral-400">
                  Escribe un ID.
                </p>
              )
            )}
          </>
        )}

        {untossed.length > 0 && <UntossedNote ids={untossed} />}

        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={!ready}>
            <Printer className="size-4" aria-hidden="true" />
            Imprimir {found.length > 1 ? `${String(found.length)} planillas` : ''}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
