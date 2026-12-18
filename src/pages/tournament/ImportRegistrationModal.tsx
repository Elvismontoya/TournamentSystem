import { Download, FileSpreadsheet, Info, LoaderCircle, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { ApiError } from '../../api/client.ts';
import type { CategoryView, Player, SheetFile, SheetImport } from '../../api/types.ts';
import { Modal } from '../../components/Modal.tsx';
import { useToast } from '../../components/toast/toastContext.ts';
import { Button } from '../../components/ui/Button.tsx';
import { ConsentNote } from '../../features/participants/ConsentNote.tsx';
import { templateLeagues } from '../../features/participants/importTemplate.ts';
import {
  readRegistrationFile,
  REGISTRATION_FILE_ACCEPT,
} from '../../features/participants/readRegistrationFile.ts';
import { downloadRegistrationTemplate } from '../../features/participants/registrationTemplate.ts';

interface ImportRegistrationModalProps {
  onClose: () => void;
  /** The tournament's name and competitions: the template has a block per competition. */
  tournamentName: string;
  competitions: CategoryView[];
  /** The tournament's players: their leagues go in the template's list of leagues. */
  players: Player[];
  /** What importing the files would do (nothing is saved). */
  onPreview: (files: SheetFile[]) => Promise<SheetImport>;
  /** Imports them; rejects with ApiError (one detail per problem). */
  onImport: (files: SheetFile[]) => Promise<SheetImport>;
}

const plural = (count: number, one: string, many: string) =>
  `${String(count)} ${count === 1 ? one : many}`;

/** "12 jugadores nuevos, 3 parejas…": what an import adds. */
function summary(result: SheetImport): string[] {
  return [
    result.added > 0 && plural(result.added, 'jugador nuevo', 'jugadores nuevos'),
    result.updated > 0 &&
      plural(result.updated, 'ya inscrito suma inscripciones', 'ya inscritos suman inscripciones'),
    result.individual > 0 &&
      plural(result.individual, 'inscripción en individual', 'inscripciones en individual'),
    result.pairs > 0 && plural(result.pairs, 'pareja', 'parejas'),
    result.teams > 0 && plural(result.teams, 'equipo', 'equipos'),
  ].filter((line) => line !== false);
}

/**
 * Registers the players of the leagues' files (the tournament's template, one per league):
 * several can be chosen at once, and imported again later. Players already registered (same
 * document, or same name and category) aren't repeated: they get what's new. The numbers of
 * each file are only its own: the app gives the tournament's Nr.
 */
export function ImportRegistrationModal({
  onClose,
  tournamentName,
  competitions,
  players,
  onPreview,
  onImport,
}: ImportRegistrationModalProps) {
  const toast = useToast();
  const [files, setFiles] = useState<SheetFile[] | null>(null);
  const [fileNames, setFileNames] = useState<string[]>([]);
  const [problems, setProblems] = useState<string[]>([]);
  const [unknownBlocks, setUnknownBlocks] = useState<string[]>([]);
  const [preview, setPreview] = useState<SheetImport | null>(null);
  const [reading, setReading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const choose = async (chosen: File[]) => {
    setFileNames(chosen.map((file) => file.name));
    setFiles(null);
    setPreview(null);
    setProblems([]);
    setUnknownBlocks([]);
    setError(null);
    setReading(true);
    try {
      const read = await Promise.all(
        chosen.map((file) => readRegistrationFile(file, competitions)),
      );
      const sheets = read.map((entry) => entry.sheet);
      // A file's own problems go with its name when there are several.
      const named = (entry: (typeof read)[number], list: string[]) =>
        read.length > 1 ? list.map((item) => `${entry.sheet.name}: ${item}`) : list;
      setProblems(read.flatMap((entry) => named(entry, entry.problems)));
      setUnknownBlocks([...new Set(read.flatMap((entry) => entry.unknownBlocks))]);
      setFiles(sheets);
      setPreview(await onPreview(sheets));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No se pudo leer el archivo.');
    } finally {
      setReading(false);
    }
  };

  const errors = [...problems, ...(preview?.errors ?? [])];
  const lines = preview ? summary(preview) : [];
  const canImport =
    files !== null && preview !== null && errors.length === 0 && lines.length > 0 && !importing;

  return (
    <Modal
      open
      onClose={() => {
        if (!importing) onClose();
      }}
      size="lg"
      title="Importar inscripciones"
      description="Sube las planillas de las ligas, hechas con la plantilla de este torneo. Puedes elegir varias a la vez."
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!canImport) return;
          setImporting(true);
          setError(null);
          onImport(files).then(
            (result) => {
              toast.success('Inscripciones importadas', `${summary(result).join(', ')}.`);
              onClose();
            },
            (failure: unknown) => {
              setImporting(false);
              setError(failure instanceof ApiError ? failure.message : 'No se pudo importar.');
            },
          );
        }}
        className="space-y-5"
      >
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-neutral-700 bg-neutral-850 px-6 py-8 text-center transition-colors focus-within:border-primary-500 hover:border-primary-500/60">
          <span className="grid size-11 place-items-center rounded-xl bg-primary-500/15 text-primary-300">
            {reading ? (
              <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
            ) : (
              <FileSpreadsheet className="size-5" aria-hidden="true" />
            )}
          </span>
          <span className="font-display text-sm font-medium text-white">
            {fileNames.length > 0 ? fileNames.join(', ') : 'Elige las planillas (Excel)'}
          </span>
          <span className="text-xs text-neutral-500">
            Una por liga · se leen las hojas Jugadores, Individual, Equipos y Dobles
          </span>
          <input
            type="file"
            name="files"
            multiple
            accept={REGISTRATION_FILE_ACCEPT}
            className="sr-only"
            onChange={(event) => {
              const chosen = [...(event.target.files ?? [])];
              if (chosen.length > 0) void choose(chosen);
              // Choosing the same files again (after fixing them) reads them again.
              event.target.value = '';
            }}
          />
        </label>

        <div className="rounded-xl border border-white/10 px-4 py-3 text-xs text-neutral-400">
          <p>
            Cada liga llena su planilla: en <strong className="text-neutral-200">Jugadores</strong>{' '}
            cada jugador una vez (con su documento), y en las hojas de cada modalidad el Nº del
            jugador en cada categoría que juega. El Nº es solo de esa planilla: la app le da el Nr.
            del torneo.
          </p>
          <p className="mt-1">
            Se suma a lo ya inscrito: un jugador con el mismo documento (o el mismo nombre y
            categoría) no se repite, y la misma planilla subida otra vez no cambia nada.
          </p>
        </div>

        {preview && lines.length > 0 && (
          <div className="rounded-xl border border-primary-500/30 bg-primary-500/5 px-4 py-3 text-sm text-neutral-200">
            <p className="font-medium">Se importará:</p>
            <ul className="mt-1 list-inside list-disc text-neutral-300">
              {lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        )}
        {preview && lines.length === 0 && errors.length === 0 && (
          <p className="text-sm text-neutral-400">
            Todo lo de {fileNames.length === 1 ? 'esta planilla' : 'estas planillas'} ya está
            inscrito: no hay nada nuevo.
          </p>
        )}
        {preview && preview.existing > 0 && (
          <p className="text-xs text-neutral-500">
            {plural(preview.existing, 'fila ya estaba inscrita', 'filas ya estaban inscritas')} y no
            se repite{preview.existing === 1 ? '' : 'n'}.
          </p>
        )}

        {[...(preview?.notices ?? []), ...unknownBlocks.map(unknownBlockNotice)].map((notice) => (
          <p key={notice} className="flex items-start gap-2 text-xs text-neutral-400">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {notice}
          </p>
        ))}

        {errors.length > 0 && (
          <div className="rounded-xl border border-tertiary-500/40 bg-tertiary-500/10 px-4 py-3 text-sm text-tertiary-200">
            <p className="font-medium">Corrige esto en la planilla y vuelve a elegirla:</p>
            <ul className="mt-2 flex max-h-56 flex-col gap-1 overflow-y-auto">
              {errors.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        )}

        {error && (
          <p role="alert" className="text-sm text-red-300">
            {error}
          </p>
        )}

        <ConsentNote />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            disabled={downloading}
            onClick={() => {
              setDownloading(true);
              setError(null);
              downloadRegistrationTemplate(tournamentName, competitions, templateLeagues(players))
                .catch(() => {
                  setError('No se pudo descargar la plantilla.');
                })
                .finally(() => {
                  setDownloading(false);
                });
            }}
            className="inline-flex items-center gap-2 text-sm font-medium text-primary-300 hover:underline disabled:opacity-60"
          >
            {downloading ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="size-4" aria-hidden="true" />
            )}
            Descargar plantilla (Excel)
          </button>
          <div className="flex gap-3">
            <Button variant="ghost" onClick={onClose} disabled={importing}>
              Cancelar
            </Button>
            <Button type="submit" disabled={!canImport}>
              {importing && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
              Importar
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

/** A block of a competition the tournament doesn't play (another template, or removed). */
function unknownBlockNotice(title: string): string {
  return `«${title}» no es una competencia de este torneo: ese bloque no se importa.`;
}
