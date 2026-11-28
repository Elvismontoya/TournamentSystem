import { Printer } from 'lucide-react';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import type { KnockoutView } from '../../api/types.ts';
import { Modal } from '../../components/Modal.tsx';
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

/**
 * Prints knockout scoresheets by their match ID (the number on the bracket): one or several
 * ("5, 6" or a range "5-8"), two per sheet.
 */
export function PrintMatchModal({
  competition,
  knockout,
  onClose,
}: {
  /** Competition key ("Sub 19 · Femenino"). */
  competition: string;
  knockout: KnockoutView;
  onClose: () => void;
}) {
  const { slug = '' } = useParams();
  const matches = numberedMatches(knockout);
  // Starts on the next match still to play (with both players known).
  const [value, setValue] = useState(() => nextPendingId(matches));
  const first = matches.at(0)?.id ?? 0;
  const last = matches.at(-1)?.id ?? 0;

  const ids = parseMatchIds(value);
  const found = ids.flatMap((id) => matches.filter((candidate) => candidate.id === id));
  const missing = ids.filter((id) => !matches.some((candidate) => candidate.id === id));
  const ready = found.length > 0 && missing.length === 0;

  return (
    <Modal
      open
      onClose={onClose}
      title="Imprimir partido"
      description={`${competition}: escribe el ID de uno o varios partidos (el número de cada partido en las llaves). Se imprimen 2 planillas por hoja.`}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!ready) return;
          const keys = found.map(({ match }) => `k${String(match.round)}-${String(match.index)}`);
          printInPage(printUrl(slug, competition, matchSheetsPath(keys)));
          onClose();
        }}
        className="space-y-5"
      >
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
