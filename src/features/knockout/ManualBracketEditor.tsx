import { CircleCheck, Lock, TriangleAlert } from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from '../../components/ui/Button.tsx';
import { CompactLayout, HalfArrow, type SlotInfo } from './BracketView.tsx';
import type { BracketSlot, KnockoutDraw } from '../../api/types.ts';

/** Result of looking up a player Nr.: the qualifier slot they occupy, or why not. */
export type BibResolution = { slot: BracketSlot } | { error: string };

interface ManualBracketEditorProps {
  draw: KnockoutDraw;
  describe: (slot: BracketSlot) => SlotInfo;
  /**
   * Finds the slot of the player with this Nr.: the qualifier (1.º/2.º of a group) they are,
   * or, in doubles, their pair.
   */
  resolveBib: (bib: number) => BibResolution;
  onMove: (position: number, slot: BracketSlot) => void;
  onDone: () => void;
  /**
   * A bracket of pairs without groups (doubles): seeds 1 and 2 are fixed only when the draw is
   * seeded (`seeded`), and there is no 1.º/2.º rule to check.
   */
  direct?: boolean;
  seeded?: boolean;
  /** Equipos: any player's Nr. finds their team. */
  teams?: boolean;
}

type ByPosition = Partial<Record<number, string>>;

const FIXED_SEED = 'Es la siembra 1 o 2: su posición es fija (arriba o abajo del todo).';

function without(record: ByPosition, key: number): ByPosition {
  return { ...record, [key]: undefined };
}

/**
 * Hand-made bracket: in each position you type the player's Nr., and their place in the
 * bracket (1.º G1, 2.º G3…) follows from it by itself. Putting someone who sits elsewhere
 * swaps the two positions (a bye too), so the bracket always keeps everyone exactly once.
 * Rule warnings update live.
 */
export function ManualBracketEditor({
  draw,
  describe,
  resolveBib,
  onMove,
  onDone,
  direct = false,
  seeded = true,
  teams = false,
}: ManualBracketEditorProps) {
  const idPrefix = useId();
  const { size, slots, warnings } = draw;
  const fixedPositions = !direct || seeded;
  /** Seeds 1 and 2 (winners of groups 1 and 2, or the two best pairs) stay top and bottom. */
  const isFixedSeed = (slot: BracketSlot) => {
    if (direct) {
      const key = JSON.stringify(slot);
      return (
        fixedPositions &&
        [slots.at(0), slots.at(size - 1)].some((fixed) => JSON.stringify(fixed) === key)
      );
    }
    return slot.kind === 'qualifier' && slot.place === 1 && slot.groupIndex <= 1;
  };
  // Nr. being typed per position (applied on Enter or when leaving the box) and errors.
  const [drafts, setDrafts] = useState<ByPosition>({});
  const [errors, setErrors] = useState<ByPosition>({});

  const commit = (position: number) => {
    const raw = drafts[position];
    if (raw === undefined) return;
    if (raw.trim() === '') {
      setDrafts((current) => without(current, position));
      setErrors((current) => without(current, position));
      return;
    }
    const resolution = resolveBib(Number(raw));
    if ('error' in resolution) {
      setErrors((current) => ({ ...current, [position]: resolution.error }));
      return;
    }
    if (isFixedSeed(resolution.slot)) {
      setErrors((current) => ({ ...current, [position]: FIXED_SEED }));
      return;
    }
    onMove(position, resolution.slot);
    setDrafts((current) => without(current, position));
    setErrors((current) => without(current, position));
  };

  const renderPosition = (position: number) => {
    const slot = slots[position - 1];
    const info = describe(slot);
    const bibId = `${idPrefix}-nr-${String(position)}`;
    const error = errors[position];
    const fixed = fixedPositions && (position === 1 || position === size);
    const bibValue = drafts[position] ?? (info.player ? String(info.player.bib) : '');

    return (
      <div key={position} className="flex flex-col px-2 py-1">
        <div className="flex items-center gap-2 text-sm">
          <span className="w-6 shrink-0 text-right text-xs text-neutral-500 tabular-nums">
            {position}
          </span>
          <HalfArrow position={position} size={size} />
          {fixed ? (
            // Seed 1 or 2: its position can't change.
            <span
              title="Siembra fija: no se puede cambiar"
              className="flex h-7 w-12 shrink-0 items-center justify-center gap-0.5 rounded-md border border-white/10 bg-neutral-900 font-display text-sm font-bold text-neutral-400 tabular-nums"
            >
              <Lock className="size-3" aria-hidden="true" />
              {info.player?.bib ?? '—'}
              <span className="sr-only">Siembra fija en la posición {position}</span>
            </span>
          ) : (
            <>
              <label htmlFor={bibId} className="sr-only">
                Nr. del jugador en la posición {position}
              </label>
              <input
                id={bibId}
                type="text"
                inputMode="numeric"
                maxLength={4}
                placeholder="Nr."
                value={bibValue}
                aria-invalid={error !== undefined}
                onChange={(event) => {
                  const digits = event.target.value.replace(/\D/g, '');
                  setDrafts((current) => ({ ...current, [position]: digits }));
                }}
                onBlur={() => {
                  commit(position);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    commit(position);
                  }
                }}
                className={`h-7 w-12 shrink-0 rounded-md border bg-neutral-850 text-center font-display text-sm font-bold text-primary-200 tabular-nums placeholder:text-xs placeholder:font-normal placeholder:text-neutral-600 focus:ring-2 focus:ring-primary-500/30 focus:outline-none ${
                  error ? 'border-red-500/60' : 'border-neutral-700 focus:border-primary-500'
                }`}
              />
            </>
          )}
          {/* Where the player comes from: follows from the Nr., not chosen by hand. */}
          <span
            title="Se define solo con el Nr. del jugador"
            className={`w-16 shrink-0 rounded-md px-1.5 py-1 text-center font-display text-xs font-semibold ${
              slot.kind === 'bye'
                ? 'bg-neutral-800 text-neutral-500'
                : info.place === 1 || (direct && slot.kind === 'entry')
                  ? 'bg-primary-500/20 text-primary-200'
                  : 'bg-neutral-700 text-neutral-200'
            }`}
          >
            {info.label}
          </span>
          {info.player ? (
            <>
              <span
                className="min-w-0 flex-1 truncate text-neutral-100"
                title={`${info.player.name} · ${info.player.delegation}`}
              >
                {info.player.name}
              </span>
              <span className="hidden max-w-36 shrink-0 truncate text-xs text-neutral-500 2xl:block">
                {info.player.delegation}
              </span>
            </>
          ) : (
            <span className="min-w-0 flex-1 truncate text-xs text-neutral-500 italic">
              {slot.kind === 'bye' ? '' : 'Por definir'}
            </span>
          )}
        </div>
        {error && <p className="mt-1 pl-14 text-xs text-red-300">{error}</p>}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-5">
      {direct && teams ? (
        <p className="text-sm text-neutral-400">
          Escribe el <strong className="text-neutral-200">Nr.</strong> de cualquier jugador del
          equipo en la posición donde va (se aplica al pulsar Enter o salir de la casilla). Si ese
          equipo ya estaba en la otra posición, se intercambian.
        </p>
      ) : direct ? (
        <p className="text-sm text-neutral-400">
          Escribe el <strong className="text-neutral-200">Nr.</strong> de uno de los dos jugadores
          de la pareja en la posición donde va (se aplica al pulsar Enter o salir de la casilla). Si
          esa pareja ya estaba en otra posición, se intercambian (también con un bye); una pareja
          que no está en la llave solo puede ocupar un bye.
          {fixedPositions && ' Las siembras 1 y 2 (arriba y abajo del todo) son fijas.'}
        </p>
      ) : teams ? (
        <p className="text-sm text-neutral-400">
          Escribe el <strong className="text-neutral-200">Nr.</strong> de cualquier jugador del
          equipo en la posición donde va (se aplica al pulsar Enter o salir de la casilla); su
          puesto (1.º G1, 2.º G3…) se define solo. Si ese equipo ya estaba en otra posición, se
          intercambian (también con un bye). Las siembras 1 y 2 (arriba y abajo del todo) son fijas.
        </p>
      ) : (
        <p className="text-sm text-neutral-400">
          Escribe el <strong className="text-neutral-200">Nr.</strong> del jugador en la posición
          donde va (se aplica al pulsar Enter o salir de la casilla); su puesto (1.º G1, 2.º G3…) se
          define solo. Si ese jugador ya estaba en otra posición, se intercambian (también con un
          bye). Las siembras 1 y 2 (arriba y abajo del todo) son fijas.
        </p>
      )}

      {direct && warnings.length === 0 ? null : warnings.length > 0 ? (
        <ul className="flex flex-col gap-1 rounded-xl border border-tertiary-500/40 bg-tertiary-500/10 px-4 py-3 text-sm text-tertiary-200">
          {warnings.map((warning) => (
            <li key={warning} className="flex items-start gap-2">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {warning}
            </li>
          ))}
        </ul>
      ) : (
        <p className="flex items-center gap-2 rounded-xl border border-secondary-500/30 bg-secondary-500/10 px-4 py-3 text-sm text-secondary-300">
          <CircleCheck className="size-4 shrink-0" aria-hidden="true" />
          Cumple las reglas: ningún 2.º está en la misma mitad que su 1.º.
        </p>
      )}

      <CompactLayout size={size} renderRow={renderPosition} />

      <div className="flex justify-end">
        <Button onClick={onDone}>Listo</Button>
      </div>
    </div>
  );
}
