import { Printer } from 'lucide-react';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { participantBib, participantName, type GroupView } from '../../api/types.ts';
import { Modal } from '../../components/Modal.tsx';
import { UntossedNote } from './UntossedNote.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Field, Input } from '../../components/ui/form.tsx';
import {
  matchSheetsPath,
  nextPendingId,
  numberedGroupMatches,
  parseMatchIds,
  printInPage,
  printUrl,
} from './printing.ts';
import type { GroupPrintKind as Kind, GroupPrintStart } from './printOptions.ts';

const ALL = 'todos';

/** Key of a group match's scoresheet on the print page. */
const sheetKey = (groupIndex: number, matchIndex: number) =>
  `g${String(groupIndex)}-${String(matchIndex)}`;

/**
 * Prints a group's sheet (or every group's, one per page), or the individual scoresheets of
 * the matches whose ID is typed ("5, 6", "1-10"), two per page. Equipos only prints its two
 * sheets of each encounter (lineups and encounter), one per page: no group sheet.
 */
export function PrintGroupsModal({
  competition,
  groups,
  wholeGroupsOnly = false,
  teams = false,
  start = {},
  onClose,
}: {
  /** Competition key ("Sub 19 · Femenino"). */
  competition: string;
  groups: GroupView[];
  /**
   * Only the group's sheet (the Grupos section): no choice of individual scoresheets. Not in
   * Equipos (it has no group sheet).
   */
  wholeGroupsOnly?: boolean;
  /** Equipos: one sheet per encounter (and per page), of the encounter or of the lineups. */
  teams?: boolean;
  /** What comes chosen (from the print button's menu). */
  start?: GroupPrintStart;
  onClose: () => void;
}) {
  const { slug = '' } = useParams();
  const [chosen, setChosen] = useState('0');
  // The group's sheet (table and every match), or individual scoresheets by match ID.
  const [kind, setKind] = useState<Kind>(start.kind ?? (teams ? 'lineups' : 'group'));
  const groupOnly = wholeGroupsOnly && !teams;
  const numbered = numberedGroupMatches(groups);
  // Starts on the next match still to play.
  const [value, setValue] = useState(() => nextPendingId(numbered));
  // Some scoresheets by their Match ID, or every group match's.
  const [allMatches, setAllMatches] = useState(start.all === true && start.kind !== 'group');
  // One group's sheet, or every group's (one per page).
  const [allGroups, setAllGroups] = useState(start.all === true && start.kind === 'group');

  const ids = allMatches ? [] : parseMatchIds(value);
  const found = allMatches
    ? numbered
    : ids.flatMap((id) => numbered.filter((candidate) => candidate.id === id));
  const missing = ids.filter((id) => !numbered.some((candidate) => candidate.id === id));
  const byId = kind !== 'group';
  // The encounter's sheet puts the ABC team on the left: it waits for the toss.
  const untossed =
    teams && kind === 'ids'
      ? found.filter(({ match }) => match.encounter?.lineup.abc === null).map(({ id }) => id)
      : [];
  const ready = !byId || (found.length > 0 && missing.length === 0 && untossed.length === 0);
  // Two scoresheets a page; one encounter a page in Equipos.
  const perPage = teams ? 1 : 2;
  const pageCount = Math.ceil(numbered.length / perPage);

  const path = () => {
    if (kind === 'group') return `grupo/${allGroups ? ALL : chosen}`;
    const sheets = matchSheetsPath(
      found.map(({ groupIndex, match }) => sheetKey(groupIndex, match.index)),
    );
    return kind === 'lineups' ? `${sheets}&planilla=inscripcion` : sheets;
  };

  const options = groups.map((group, index) => ({
    value: String(index),
    label: `Grupo ${group.name}`,
    detail: teams
      ? `${String(group.players.length)} equipos · ${String(group.total)} enc.`
      : `${String(group.players.length)} jug. · ${String(group.total)} part.`,
  }));
  const kinds: { value: Kind; label: string; detail: string }[] = teams
    ? [
        {
          value: 'lineups',
          label: 'Planilla de inscripción',
          detail: 'Las alineaciones de los dos equipos, 1 encuentro por hoja',
        },
        {
          value: 'ids',
          label: 'Planilla del encuentro',
          detail: 'Los 5 partidos de cada encuentro, 1 por hoja',
        },
      ]
    : [
        { value: 'group', label: 'Planilla del grupo', detail: 'La tabla y todos sus partidos' },
        {
          value: 'ids',
          label: 'Planillas por Match ID',
          detail: 'Una por partido, 2 por hoja',
        },
      ];
  const unit = teams ? 'encuentros' : 'partidos';
  const first = numbered.at(0)?.id ?? 0;
  const last = numbered.at(-1)?.id ?? 0;

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Imprimir planilla"
      description={`${competition}: elige ${groupOnly ? 'el grupo' : 'qué imprimir'}. Se abre el diálogo de imprimir (también puedes guardar en PDF).`}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!ready) return;
          printInPage(printUrl(slug, competition, path()));
          onClose();
        }}
        className="space-y-5"
      >
        {!groupOnly && (
          <fieldset>
            <legend className="mb-2 font-display text-sm font-medium text-neutral-300">
              Qué imprimir
            </legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {kinds.map((option) => {
                const checked = kind === option.value;
                return (
                  <label
                    key={option.value}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors ${
                      checked
                        ? 'border-primary-500/60 bg-primary-500/10'
                        : 'border-neutral-700 hover:border-neutral-500'
                    }`}
                  >
                    <input
                      type="radio"
                      name="print-kind"
                      value={option.value}
                      checked={checked}
                      aria-label={option.label}
                      onChange={() => {
                        setKind(option.value);
                      }}
                      className="size-4 accent-primary-500"
                    />
                    <span>
                      <span className="block font-medium text-white">{option.label}</span>
                      <span className="text-xs text-neutral-400">{option.detail}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}

        {byId && (
          <label className="flex w-fit cursor-pointer items-center gap-2.5 text-sm text-neutral-200">
            <input
              type="checkbox"
              checked={allMatches}
              onChange={(event) => {
                setAllMatches(event.target.checked);
              }}
              className="size-4 accent-primary-500"
            />
            Todos los {unit} ({numbered.length})
          </label>
        )}

        {byId && allMatches ? (
          <p className="rounded-xl border border-neutral-700 px-4 py-3 text-sm text-neutral-300">
            Se imprimen las {numbered.length} planillas de los {unit} de grupo, del #{first} al #
            {last}, en {pageCount} {pageCount === 1 ? 'hoja' : 'hojas'} ({perPage} por hoja).
          </p>
        ) : byId ? (
          <>
            <Field
              id="print-group-match-id"
              label={`Match ID de los ${unit}`}
              required
              hint={`Del ${String(first)} al ${String(last)}. Varios: 5, 6 · una ronda o un bloque: ${String(first)}-${String(Math.min(first + groups.length - 1, last))}.`}
            >
              <Input
                id="print-group-match-id"
                type="text"
                inputMode="numeric"
                value={value}
                aria-describedby="print-group-match-id-hint"
                onChange={(event) => {
                  setValue(event.target.value);
                }}
              />
            </Field>
            {missing.length > 0 && (
              <p className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                No hay {missing.length === 1 ? 'ningún partido con el ID' : 'partidos con los ID'}{' '}
                {missing.join(', ')} en los grupos.
              </p>
            )}
            {found.length > 0 ? (
              <ul className="flex max-h-64 flex-col gap-2 overflow-y-auto">
                {found.map(({ id, match, group }) => (
                  <li key={id} className="rounded-xl border border-neutral-700 px-4 py-3 text-sm">
                    <p className="font-display font-semibold text-white">
                      #{id} · Grupo {group.name} · {match.players[0] + 1}-{match.players[1] + 1}
                    </p>
                    {match.players.map((position) => {
                      const player = group.players.at(position);
                      return (
                        <p key={position} className="text-neutral-300">
                          {player
                            ? `${participantBib(player) || '–'} · ${participantName(player)}`
                            : `${String(position + 1)} del Grupo ${group.name}`}
                        </p>
                      );
                    })}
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
        ) : (
          <>
            <label className="flex w-fit cursor-pointer items-center gap-2.5 text-sm text-neutral-200">
              <input
                type="checkbox"
                checked={allGroups}
                onChange={(event) => {
                  setAllGroups(event.target.checked);
                }}
                className="size-4 accent-primary-500"
              />
              Todos los grupos ({groups.length}) · una hoja por grupo
            </label>
            {!allGroups && (
              <fieldset>
                <legend className="mb-2 font-display text-sm font-medium text-neutral-300">
                  Grupo
                </legend>
                {/* Up to 4 groups a row, so a tournament with many groups doesn't get a long list. */}
                <div className="grid max-h-[50dvh] grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-4">
                  {options.map((option) => {
                    const checked = chosen === option.value;
                    return (
                      <label
                        key={option.value}
                        className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm transition-colors ${
                          checked
                            ? 'border-primary-500/60 bg-primary-500/10'
                            : 'border-neutral-700 hover:border-neutral-500'
                        }`}
                      >
                        <input
                          type="radio"
                          name="print-group"
                          value={option.value}
                          checked={checked}
                          aria-label={option.label}
                          onChange={() => {
                            setChosen(option.value);
                          }}
                          className="size-4 accent-primary-500"
                        />
                        <span>
                          <span className="block font-medium text-white">{option.label}</span>
                          <span className="text-xs text-neutral-400">{option.detail}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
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
            Imprimir
            {byId && found.length > 1 ? ` ${String(found.length)} planillas` : ''}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
