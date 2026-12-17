import { X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Button } from '../../components/ui/Button.tsx';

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
