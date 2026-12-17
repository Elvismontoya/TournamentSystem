import { Check, Minus, Plus, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { LiveMatchView, Side } from '../../api/broadcast.ts';
import { Button } from '../../components/ui/Button.tsx';
import { setWinner } from './scoreboardActions.ts';
import { SIDES, sideName } from './scoreboardRules.ts';

/** Longest name (the server's limit). */
const NAME_MAX = 120;

/**
 * A player's name as the broadcast shows it, editable right there (a misspelt name, a
 * nickname): saved on leaving the box or with Enter; Esc or an empty box puts it back. Only the
 * scoreboard changes: the tournament keeps its players.
 */
export function NameField({
  name,
  serving,
  onRename,
  className = 'text-sm sm:text-lg',
}: {
  name: string;
  serving: boolean;
  onRename: (name: string) => void;
  /** Its size (the panel's rows, the touchpad's table). */
  className?: string;
}) {
  const [draft, setDraft] = useState(name);

  const save = () => {
    const value = draft.trim();
    if (value === '' || value === name) {
      setDraft(name);
      return;
    }
    onRename(value);
  };

  return (
    <input
      value={draft}
      maxLength={NAME_MAX}
      aria-label={`Nombre de ${name} en la transmisión`}
      title="Toca para corregir el nombre en la transmisión (en el torneo sigue igual)"
      onChange={(event) => {
        setDraft(event.target.value);
      }}
      onBlur={save}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
        if (event.key === 'Escape') {
          const input = event.currentTarget;
          setDraft(name);
          // Once it shows the name again, so that leaving the box doesn't save the draft.
          requestAnimationFrame(() => {
            input.blur();
          });
        }
      }}
      className={`-mx-1.5 min-w-0 flex-1 truncate rounded-md border border-transparent bg-transparent px-1.5 py-0.5 transition-colors outline-none hover:border-white/15 focus:border-primary-400/60 focus:bg-neutral-950/60 ${className} ${
        serving ? 'font-semibold text-white' : 'text-neutral-300'
      }`}
    />
  );
}

/** Most points a set's score takes (the server's limit). */
const POINTS_MAX = 99;

/**
 * A closed set corrected (touched on the sets): its two scores, still a won set. The server
 * checks the rest (the match can't come out won before its last set) and writes the result.
 */
export function SetEditor({
  match,
  set,
  onSave,
  onCancel,
}: {
  match: LiveMatchView;
  /** Which set: 0 the first. */
  set: number;
  onSave: (points: [number, number]) => void;
  onCancel: () => void;
}) {
  const before = match.state.sets.at(set);
  const [draft, setDraft] = useState<[number, number]>(() => before ?? [0, 0]);
  const won = setWinner(draft, match);
  const same = before?.[0] === draft[0] && before[1] === draft[1];
  const put = (side: Side, value: number) => {
    if (!Number.isInteger(value)) return;
    const next: [number, number] = [...draft];
    next[side] = Math.max(0, Math.min(POINTS_MAX, value));
    setDraft(next);
  };

  let note = `Así nadie gana el set: se gana a ${String(match.rules.gamePoints)} con ${String(match.rules.winMargin)} de diferencia.`;
  if (won !== null) note = `Lo gana ${sideName(match, won)}.`;
  if (won !== null && match.reference !== null) note += ' Se vuelve a guardar en el torneo.';

  return (
    <div className="flex animate-unfold flex-col gap-3 rounded-2xl border border-primary-400/30 bg-neutral-950/60 p-4">
      <p className="text-sm font-semibold text-neutral-100">Corregir el set {set + 1}</p>
      <div className="grid gap-2 sm:grid-cols-2 sm:gap-4">
        {SIDES.map((side) => {
          const name = sideName(match, side);
          return (
            <div key={side} className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-sm text-neutral-300">{name}</span>
              <Button
                variant="ghost"
                aria-label={`Un punto menos a ${name}`}
                disabled={draft[side] === 0}
                onClick={() => {
                  put(side, draft[side] - 1);
                }}
                className="min-h-11 px-3"
              >
                <Minus className="size-4" aria-hidden="true" />
              </Button>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={POINTS_MAX}
                value={draft[side]}
                aria-label={`Puntos de ${name} en el set ${String(set + 1)}`}
                onChange={(event) => {
                  put(side, Number(event.target.value));
                }}
                className="w-16 rounded-lg border border-white/15 bg-neutral-900 px-2 py-2 text-center font-display text-lg font-bold text-white tabular-nums outline-none focus:border-primary-400"
              />
              <Button
                variant="ghost"
                aria-label={`Un punto más a ${name}`}
                disabled={draft[side] === POINTS_MAX}
                onClick={() => {
                  put(side, draft[side] + 1);
                }}
                className="min-h-11 px-3"
              >
                <Plus className="size-4" aria-hidden="true" />
              </Button>
            </div>
          );
        })}
      </div>
      <p aria-live="polite" className="text-xs text-neutral-400">
        {note}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={won === null || same}
          onClick={() => {
            onSave(draft);
          }}
        >
          <Check className="size-4" aria-hidden="true" />
          Guardar set
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          <X className="size-4" aria-hidden="true" />
          Cancelar
        </Button>
      </div>
    </div>
  );
}

/** A question with its answers (the children) and «Cancelar». */
export function Confirm({
  text,
  onCancel,
  children,
}: {
  text: string;
  onCancel: () => void;
  children: ReactNode;
}) {
  return (
    <div className="flex animate-unfold flex-col gap-3 rounded-2xl border border-white/10 bg-neutral-950/50 p-4">
      <p className="text-sm text-neutral-200">{text}</p>
      <div className="flex flex-wrap gap-2">
        {children}
        <Button variant="ghost" onClick={onCancel}>
          <X className="size-4" aria-hidden="true" />
          Cancelar
        </Button>
      </div>
    </div>
  );
}
