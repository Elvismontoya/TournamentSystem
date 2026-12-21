import { Check, ExternalLink, PenLine, X, MonitorPlay } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/ui/Button.tsx';
import { Input } from '../../components/ui/form.tsx';

const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;

/**
 * The table's YouTube broadcast: the link of its live stream, pasted by whoever runs it (the
 * public page shows it with the table's live score).
 */
export function YoutubeStream({
  table,
  youtube,
  onSave,
}: {
  table: number;
  /** The video's id, or null. */
  youtube: string | null;
  /** Saves the link (null takes it away); resolves to whether it was saved. */
  onSave: (url: string | null) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [link, setLink] = useState('');
  const [saving, setSaving] = useState(false);

  const save = (url: string | null) => {
    setSaving(true);
    void onSave(url).then((saved) => {
      setSaving(false);
      if (saved) {
        setEditing(false);
        setLink('');
      }
    });
  };

  if (!editing && youtube) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-white/10 bg-neutral-950/40 px-4 py-2.5">
        <MonitorPlay className="size-5 shrink-0 text-red-500" aria-hidden="true" />
        <p className="min-w-0 flex-1 basis-60 text-sm text-neutral-300">
          Directo de la mesa {table}
          <a
            href={watchUrl(youtube)}
            target="_blank"
            rel="noreferrer"
            className="flex max-w-full items-center gap-1 text-primary-200 underline-offset-2 hover:underline"
          >
            <span className="truncate">youtube.com/watch?v={youtube}</span>
            <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
          </a>
        </p>
        <div className="flex gap-1 max-sm:w-full max-sm:pl-8">
          <Button
            variant="ghost"
            className="px-3"
            onClick={() => {
              setEditing(true);
            }}
          >
            <PenLine className="size-4" aria-hidden="true" />
            Cambiar
          </Button>
          <Button
            variant="ghost"
            className="px-3"
            disabled={saving}
            onClick={() => {
              save(null);
            }}
          >
            <X className="size-4" aria-hidden="true" />
            Quitar
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (link.trim()) save(link.trim());
      }}
      className="flex flex-col gap-2 rounded-2xl border border-dashed border-white/15 bg-neutral-950/40 px-4 py-3 sm:flex-row sm:items-center"
    >
      <label
        htmlFor={`youtube-${String(table)}`}
        className="flex shrink-0 items-center gap-2 text-sm text-neutral-300"
      >
        <MonitorPlay className="size-5 text-red-500" aria-hidden="true" />
        Directo de YouTube
      </label>
      <Input
        id={`youtube-${String(table)}`}
        type="text"
        inputMode="url"
        autoComplete="off"
        value={link}
        placeholder="https://youtube.com/live/…"
        onChange={(event) => {
          setLink(event.target.value);
        }}
        className="flex-1 sm:mt-0"
      />
      <div className="flex gap-1">
        <Button type="submit" disabled={saving || !link.trim()} className="px-4">
          <Check className="size-4" aria-hidden="true" />
          Guardar
        </Button>
        {youtube && (
          <Button
            variant="ghost"
            className="px-3"
            onClick={() => {
              setEditing(false);
              setLink('');
            }}
          >
            Cancelar
          </Button>
        )}
      </div>
    </form>
  );
}
