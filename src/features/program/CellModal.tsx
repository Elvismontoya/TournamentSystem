import { useState } from 'react';
import { TEAM_MODALITY, type ProgramItem } from '../../api/types.ts';
import { Modal } from '../../components/Modal.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Field } from '../../components/ui/form.tsx';
import { EventPicker } from './EventPicker.tsx';
import {
  groupMatchLabel,
  groupPlayers,
  groupTurnSize,
  roundKey,
  roundName,
  takeTurnRow,
  turnQueue,
  type Placement,
  type ProgramEvent,
} from './events.ts';
import { SegmentedIndicator } from '../../components/ui/SegmentedIndicator.tsx';

const selectClass =
  'mt-1 block w-full rounded-xl border border-white/10 bg-neutral-950/60 px-3.5 py-2.5 text-sm text-neutral-100 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30 focus:outline-none';

/** A round as the select's value: "64", "2", "2-3" (3rd place). */
const roundValue = (players: number, thirdPlace = false) =>
  `${String(players)}${thirdPlace ? '-3' : ''}`;

const KINDS: [ProgramItem['kind'], string][] = [
  ['group', 'Grupo completo'],
  ['match', 'Partido de grupo'],
  ['round', 'Ronda de llaves'],
];

/** What is already in the program, to mark it in the lists. */
export interface Placed {
  /** Groups placed whole, by competition. */
  groups: Map<string, Set<number>>;
  /** Group matches placed on their own, by competition ("groupIndex-matchIndex"). */
  matches: Map<string, Set<string>>;
  /** Cells already taken by each knockout round, by roundKey(). */
  rounds: Map<string, number>;
}

/**
 * What goes in a cell: an event (competition) and a whole group, one match of a group, or a
 * round of its bracket. A new cell also brings what follows and isn't programmed yet (the next
 * groups, the same match of the next groups, every match of the round), placed from this
 * table on (ProgramPage).
 */
export function CellModal({
  title,
  item,
  events,
  defaultCompetition,
  placed,
  rowFree,
  rowTables,
  onSave,
  onClose,
}: {
  /** "SÁBADO 18 DE JULIO · 07:45 · Mesa 3". */
  title: string;
  item: ProgramItem | undefined;
  /** The categories that can be programmed (groups drawn; doubles, 2 pairs). */
  events: ProgramEvent[];
  /** The one chosen for a new cell (the page's category). */
  defaultCompetition: string;
  placed: Placed;
  /** Empty tables of this row from this one on (this one included): "Solo esta ronda". */
  rowFree: number;
  /** "Mesa 3" to "Mesa 8": where "Solo esta ronda" puts them. */
  rowTables: { first: number; last: number };
  /** What goes from this cell on (null clears this cell). */
  onSave: (placement: Placement | null) => void;
  onClose: () => void;
}) {
  const [competition, setCompetition] = useState(
    item?.competition ??
      (events.some((entry) => entry.key === defaultCompetition)
        ? defaultCompetition
        : (events.at(0)?.key ?? '')),
  );
  const event = events.find((entry) => entry.key === competition);
  // Equipos: its groups go encounter by encounter (each one lasts an encounter), never whole.
  const teams = event?.modality === TEAM_MODALITY;
  const matchWord = teams ? 'encuentro' : 'partido';
  const matchWords = teams ? 'encuentros' : 'partidos';
  const firstFreeGroup = () => {
    const taken = placed.groups.get(competition) ?? new Set<number>();
    for (let index = 0; index < (event?.groups ?? 0); index++) if (!taken.has(index)) return index;
    return 0;
  };
  const [group, setGroup] = useState(
    String((item && item.kind !== 'round' ? item.groupIndex : firstFreeGroup()) + 1),
  );
  // "Todos los grupos": every group not in the program yet (whole), or every match not in it
  // yet of the groups not placed whole (group matches).
  const wholeGroups = placed.groups.get(competition) ?? new Set<number>();
  const singleMatches = placed.matches.get(competition) ?? new Set<string>();
  const freeGroups = Array.from({ length: event?.groups ?? 0 }, (_, index) => index).filter(
    (index) => !wholeGroups.has(index),
  );
  const freeMatches = freeGroups
    .map((groupIndex) => {
      const groupMatches = event?.groupMatches[groupIndex] ?? [];
      return {
        groupIndex,
        matchIndexes: groupMatches
          .map((_, matchIndex) => matchIndex)
          .filter(
            (matchIndex) => !singleMatches.has(`${String(groupIndex)}-${String(matchIndex)}`),
          ),
        // Its matches played at the same time: 2 in a group of 4, 1 in a group of 3.
        perTurn: groupTurnSize(groupPlayers(groupMatches)),
      };
    })
    .filter((entry) => entry.matchIndexes.length > 0);

  // What is left to program: the groups until every one is in (whole or match by match), and
  // the knockout rounds with matches still without a cell. A cell being changed keeps what it
  // has among the choices.
  const groupsDone = freeMatches.length === 0;
  // Rounds go in order: only the first one with matches still without a cell (the round of
  // 32 once every match of the 64 is in); the 3rd place, once the semifinals are in.
  const roundLeft = (players: number, third: boolean) =>
    (third ? 1 : (event?.roundMatches[players] ?? 1)) -
    (placed.rounds.get(roundKey(competition, players, third)) ?? 0);
  const rounds = event?.rounds ?? [];
  const current = rounds.find((players) => roundLeft(players, false) > 0);
  const semisIn = !rounds.includes(4) || roundLeft(4, false) <= 0;
  const roundChoices = [
    ...rounds.map((players) => ({ players, thirdPlace: false })),
    ...(event?.thirdPlace ? [{ players: 2, thirdPlace: true }] : []),
  ].filter(({ players, thirdPlace: third }) => {
    if (
      item?.kind === 'round' &&
      item.players === players &&
      (item.thirdPlace ?? false) === third
    ) {
      return true;
    }
    return third ? semisIn && roundLeft(2, true) > 0 : players === current;
  });
  const kinds = KINDS.filter(([value]) =>
    value === 'round'
      ? roundChoices.length > 0
      : !(teams && value === 'group') &&
        (!groupsDone || (item !== undefined && item.kind !== 'round')),
  ).map(([value, label]): [ProgramItem['kind'], string] => [
    value,
    teams && value === 'match' ? 'Encuentro de grupo' : label,
  ]);
  const [chosenKind, setKind] = useState<ProgramItem['kind'] | null>(item?.kind ?? null);
  // The kind chosen, or the first left (another category may have other things left).
  const kind = kinds.some(([value]) => value === chosenKind)
    ? (chosenKind ?? 'round')
    : (kinds.at(0)?.[0] ?? 'round');
  const nothingLeft = kinds.length === 0;
  const [allGroups, setAllGroups] = useState(!item);
  const [descending, setDescending] = useState(false);
  // Only this row's empty tables (one round of matches), not the next rows.
  const [oneRow, setOneRow] = useState(false);
  const [match, setMatch] = useState(String((item?.kind === 'match' ? item.matchIndex : 0) + 1));
  const [chosenRound, setRound] = useState(
    item?.kind === 'round' ? roundValue(item.players, item.thirdPlace) : '',
  );
  // The round chosen, or the one that comes now.
  const round = roundChoices.some(
    (choice) => roundValue(choice.players, choice.thirdPlace) === chosenRound,
  )
    ? chosenRound
    : roundValue(roundChoices.at(0)?.players ?? 64, roundChoices.at(0)?.thirdPlace);

  // Only drawn groups are offered: the group, and its matches in order of play ("1-3"…).
  const groupCount = event?.groups ?? 0;
  const groupNumber = Number(group);
  const validGroup = groupNumber >= 1 && groupNumber <= groupCount;
  const matches = event?.groupMatches[groupNumber - 1] ?? [];
  const matchNumber = Number(match);
  const validMatch = matchNumber >= 1 && matchNumber <= matches.length;
  // "Todos los grupos" can be chosen on a new cell, with something left to place.
  const allList = kind === 'match' ? freeMatches : freeGroups;
  const everyGroup = !item && kind !== 'round' && allGroups && allList.length > 0;
  const valid =
    event !== undefined &&
    kinds.some(([value]) => value === kind) &&
    (kind === 'round' || everyGroup || (validGroup && (kind === 'group' || validMatch)));
  const inOrder = <T,>(list: T[]) => (descending ? list.toReversed() : list);
  // The groups "Todos los grupos" takes (for the order's examples).
  const orderGroups = kind === 'match' ? freeMatches.map((entry) => entry.groupIndex) : freeGroups;

  // A new knockout round: as many tables as it has matches still without a cell (byes don't
  // play). Changing a cell: just it.
  const [roundPlayers = '64', roundThird] = round.split('-');
  const thirdPlace = roundThird === '3';
  const roundTotal = thirdPlace ? 1 : (event?.roundMatches[Number(roundPlayers)] ?? 1);
  const roundPlaced =
    placed.rounds.get(roundKey(competition, Number(roundPlayers), thirdPlace)) ?? 0;
  const roundCells = item ? 1 : Math.max(1, roundTotal - roundPlaced);

  const build = (): Placement => {
    const placement = fullPlacement();
    if (!oneRow) return placement;
    // Only this row: the first ones that fit its empty tables (for every group's matches,
    // only their next turn, so no group plays twice in the row); the rest wait.
    const items =
      placement.kind === 'line'
        ? placement.items.slice(0, rowFree)
        : takeTurnRow(turnQueue(placement.competition, placement.groups), rowFree);
    return { kind: 'line', items };
  };

  const fullPlacement = (): Placement => {
    if (kind === 'group') {
      const indexes = everyGroup ? inOrder(freeGroups) : [groupNumber - 1];
      return {
        kind: 'line',
        items: indexes.map((groupIndex) => ({ kind: 'group', competition, groupIndex })),
      };
    }
    if (kind === 'match') {
      if (everyGroup) {
        return { kind: 'turns', competition, groups: inOrder(freeMatches) };
      }
      return {
        kind: 'line',
        items: [
          { kind: 'match', competition, groupIndex: groupNumber - 1, matchIndex: matchNumber - 1 },
        ],
      };
    }
    const one: ProgramItem = thirdPlace
      ? { kind: 'round', competition, players: 2, thirdPlace: true }
      : { kind: 'round', competition, players: Number(roundPlayers) };
    return { kind: 'line', items: Array.from({ length: roundCells }, () => one) };
  };

  const plural = (count: number, one: string, many: string) =>
    `${String(count)} ${count === 1 ? one : many}`;
  const spread =
    'desde esta hacia la derecha; las que no quepan siguen en las filas siguientes (y se agregan filas si hace falta)';
  // What a new group or group match will take, said before saving.
  const groupNote = everyGroup
    ? `Van los ${plural(freeGroups.length, 'grupo', 'grupos')} que aún no están en la programación, uno por mesa: ${spread}.`
    : 'Solo este grupo, en esta mesa. Los marcados con ✓ ya están en la programación.';
  const matchCount = freeMatches.reduce((sum, entry) => sum + entry.matchIndexes.length, 0);
  const matchNote = everyGroup
    ? `Van los ${plural(matchCount, matchWord, matchWords)} de ${plural(freeMatches.length, 'grupo', 'grupos')} que aún no están en la programación, llenando solas las mesas libres: en esta fila desde esta mesa, y en las siguientes desde la mesa 1 (también las que dejó libres otra categoría). Cada grupo juega a la vez los ${matchWords} que no comparten ${teams ? 'equipo' : 'jugador'} (1-3 y 2-4 en un grupo de 4; uno en un grupo de 3), en su orden de juego: primero ese turno de todos los grupos, luego el siguiente, y así (se agregan rondas si hace falta).`
    : `Solo este ${matchWord}, en esta mesa. En el orden de juego del grupo; los marcados con ✓ ya están en la programación.`;
  // What a new round will take, said before saving.
  const roundNote =
    roundTotal - roundPlaced <= 0
      ? `Los ${plural(roundTotal, 'partido', 'partidos')} de esta ronda ya están en la programación: se agrega una mesa más.`
      : `${roundPlaced > 0 ? `Faltan ${plural(roundTotal - roundPlaced, 'partido', 'partidos')} de ${String(roundTotal)}` : `La ronda tiene ${plural(roundTotal, 'partido', 'partidos')}`}: ${roundCells === 1 ? 'ocupa esta mesa' : `ocupa ${String(roundCells)} mesas, ${spread}`}.`;

  // "Solo esta ronda": offered on a new cell when more than one thing would be placed.
  const fullCount = (() => {
    if (item || !valid) return 0;
    const placement = fullPlacement();
    return placement.kind === 'line'
      ? placement.items.length
      : placement.groups.reduce((sum, group) => sum + group.matchIndexes.length, 0);
  })();
  const rowCount = (() => {
    if (!oneRow || fullCount === 0) return 0;
    const placement = build();
    return placement.kind === 'line' ? placement.items.length : 0;
  })();
  const tablesText =
    rowTables.first === rowTables.last
      ? `la mesa ${String(rowTables.first)}`
      : `las mesas ${String(rowTables.first)} a ${String(rowTables.last)}`;

  return (
    <Modal open onClose={onClose} title="Celda de la programación" description={title}>
      <form
        onSubmit={(formEvent) => {
          formEvent.preventDefault();
          if (valid) onSave(build());
        }}
        className="space-y-5"
      >
        {/* The category to program (any that can be: isProgrammable); a filled cell keeps its own. */}
        {events.length > 1 && !item && (
          <div className="flex flex-col gap-2">
            <span className="font-display text-sm font-medium text-neutral-300">Categoría</span>
            <EventPicker
              events={events}
              value={competition}
              onChange={(key) => {
                setCompetition(key);
                // Another category has its own groups and bracket: what comes now in it.
                setGroup('1');
                setMatch('1');
                setKind(null);
                setRound('');
                setAllGroups(true);
              }}
            />
          </div>
        )}

        {nothingLeft && (
          <p className="rounded-xl border border-white/10 bg-neutral-950/40 px-4 py-3 text-sm text-neutral-300">
            Todos los grupos y las rondas de llaves de {competition} ya están en la programación.
          </p>
        )}

        {/* What is left to program: once every group is in, only the knockout rounds. */}
        <div
          role="radiogroup"
          aria-label="Qué se juega"
          hidden={nothingLeft}
          className="relative flex flex-wrap rounded-full border border-white/10 bg-neutral-900/80 p-1"
        >
          <SegmentedIndicator active={kind} />
          {kinds.map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={kind === value}
              data-segment-active={kind === value}
              onClick={() => {
                setKind(value);
              }}
              className={`relative flex-1 rounded-full px-3 py-1.5 font-display text-xs font-semibold tracking-wider whitespace-nowrap uppercase transition-colors ${
                kind === value ? 'text-white' : 'text-neutral-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {kind !== 'round' && event && (
          <Field
            id="cell-group"
            label="Grupo"
            hint={kind === 'group' ? groupNote : everyGroup ? matchNote : undefined}
          >
            <select
              id="cell-group"
              value={everyGroup ? 'todos' : group}
              onChange={(change) => {
                const value = change.target.value;
                setAllGroups(value === 'todos');
                if (value !== 'todos') setGroup(value);
                setMatch('1');
              }}
              className={selectClass}
            >
              {!item && allList.length > 0 && (
                <option value="todos">Todos los grupos ({allList.length})</option>
              )}
              {Array.from({ length: groupCount }, (_, index) => (
                <option key={index} value={String(index + 1)}>
                  Grupo {index + 1}
                  {kind === 'group' && placed.groups.get(competition)?.has(index) ? ' ✓' : ''}
                </option>
              ))}
            </select>
          </Field>
        )}

        {everyGroup && (
          <div
            role="radiogroup"
            aria-label="Orden de los grupos"
            className="relative flex rounded-full border border-white/10 bg-neutral-900/80 p-1"
          >
            <SegmentedIndicator active={descending} />
            {(
              [
                [
                  false,
                  `Ascendente (${orderGroups
                    .slice(0, 2)
                    .map((index) => `GR${String(index + 1)}`)
                    .join(', ')}…)`,
                ],
                [
                  true,
                  `Descendente (${orderGroups
                    .slice(-2)
                    .toReversed()
                    .map((index) => `GR${String(index + 1)}`)
                    .join(', ')}…)`,
                ],
              ] as const
            ).map(([value, label]) => (
              <button
                key={label}
                type="button"
                role="radio"
                aria-checked={descending === value}
                data-segment-active={descending === value}
                onClick={() => {
                  setDescending(value);
                }}
                className={`relative flex-1 rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                  descending === value ? 'text-white' : 'text-neutral-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {kind === 'match' && event && !everyGroup && (
          <Field id="cell-match" label={teams ? 'Encuentro' : 'Partido'} hint={matchNote}>
            <select
              id="cell-match"
              value={match}
              onChange={(change) => {
                setMatch(change.target.value);
              }}
              className={selectClass}
            >
              {matches.map((_, index) => (
                <option key={index} value={String(index + 1)}>
                  {index + 1}.º {matchWord} · {groupMatchLabel(event, groupNumber - 1, index)}
                  {placed.matches
                    .get(competition)
                    ?.has(`${String(groupNumber - 1)}-${String(index)}`)
                    ? ' ✓'
                    : ''}
                </option>
              ))}
            </select>
          </Field>
        )}

        {kind === 'round' && !nothingLeft && (
          <Field
            id="cell-round"
            label="Ronda"
            hint={
              item
                ? 'Los partidos de la ronda se reparten en orden por las celdas de esa ronda (por día, hora y mesa).'
                : roundNote
            }
          >
            <select
              id="cell-round"
              value={round}
              onChange={(change) => {
                setRound(change.target.value);
              }}
              className={selectClass}
            >
              {/* Only the rounds with matches still to program. */}
              {roundChoices.map(({ players, thirdPlace: third }) => (
                <option key={roundValue(players, third)} value={roundValue(players, third)}>
                  {roundName(players, third)}
                </option>
              ))}
            </select>
          </Field>
        )}

        {fullCount > 1 && (
          <div className="flex flex-col gap-1.5">
            <label className="flex w-fit cursor-pointer items-center gap-2.5 text-sm text-neutral-200">
              <input
                type="checkbox"
                checked={oneRow}
                onChange={(change) => {
                  setOneRow(change.target.checked);
                }}
                className="size-4 accent-primary-500"
              />
              Solo esta ronda ({tablesText})
            </label>
            {oneRow && (
              <p className="text-xs text-neutral-400">
                Van{' '}
                {kind === 'group'
                  ? plural(rowCount, 'grupo', 'grupos')
                  : plural(rowCount, matchWord, matchWords)}{' '}
                en las mesas libres de esta fila
                {kind === 'match' && everyGroup ? ' (el siguiente turno de cada grupo)' : ''}; lo
                que no quepa queda sin programar para ponerlo en otra fila.
              </p>
            )}
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-3">
          {item && (
            <Button
              variant="ghost"
              className="mr-auto"
              onClick={() => {
                onSave(null);
              }}
            >
              Vaciar celda
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          {!nothingLeft && (
            <Button type="submit" disabled={!competition || !valid}>
              Guardar
            </Button>
          )}
        </div>
      </form>
    </Modal>
  );
}
