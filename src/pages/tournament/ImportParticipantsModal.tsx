import {
  CircleCheck,
  Download,
  FileSpreadsheet,
  Info,
  LoaderCircle,
  TriangleAlert,
} from 'lucide-react';
import { useState } from 'react';
import { ApiError } from '../../api/client.ts';
import {
  categoriesOf,
  type CategoryMap,
  type CodeMap,
  type ImportPreview,
  type LeagueMap,
  type Player,
} from '../../api/types.ts';
import { Modal } from '../../components/Modal.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { ConsentNote } from '../../features/participants/ConsentNote.tsx';
import { downloadTemplate, templateLeagues } from '../../features/participants/importTemplate.ts';
import { PLAYER_FILE_ACCEPT, readPlayerFile } from '../../features/participants/readPlayerFile.ts';
import { ImportLeagues } from './ImportLeagues.tsx';

interface ImportParticipantsModalProps {
  open: boolean;
  onClose: () => void;
  /** The tournament's categories: where each category of the file can go. */
  categories: string[];
  /** The tournament's players: their leagues go in the template's list of leagues. */
  players: Player[];
  /** Asks the server how it reads the rows (without importing). */
  onPreview: (
    rows: string[][],
    categoryMap: CategoryMap,
    codeMap: CodeMap,
    leagueMap: LeagueMap,
  ) => Promise<ImportPreview>;
  /** Imports on the server; rejects with ApiError (one detail per problem). */
  onImport: (
    rows: string[][],
    categoryMap: CategoryMap,
    codeMap: CodeMap,
    leagueMap: LeagueMap,
  ) => Promise<void>;
}

/** Longest league code (as the server checks it). */
const MAX_CODE_LENGTH = 20;

/** "+ U19, individual, DB DM1, DX DX2, TEAM 101": what the file adds to a registered player. */
function updateText(update: ImportPreview['updates'][number]): string {
  return [
    ...update.add,
    update.individual && 'individual',
    update.doubles && `DB ${update.doubles}`,
    update.mixed && `DX ${update.mixed}`,
    update.team && `TEAM ${update.team}`,
  ]
    .filter(Boolean)
    .join(', ');
}

/**
 * "U15: 30 · U19: 12" (players to import, by tournament category). A player signed up
 * for several categories (the X under SUB 15, U19…) counts in each.
 */
function categoriesSummary({ players }: ImportPreview): string {
  const counts = new Map<string, number>();
  for (const player of players) {
    const names = categoriesOf(player);
    for (const name of names.length > 0 ? names : ['Sin categoría']) {
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }
  return [...counts].map(([name, count]) => `${name}: ${String(count)}`).join(' · ');
}

/** The preview's rows come in one after another, 30 ms apart; past the first 20, at once. */
const STAGGERED_ROWS = 20;
function staggered(index: number, className = '') {
  return index < STAGGERED_ROWS
    ? {
        className: `animate-enter ${className}`,
        style: { animationDelay: `${String(index * 30)}ms` },
      }
    : { className };
}

/** Value of the "don't import" option in the category selects. */
const SKIP = '__skip__';

/**
 * Registers many players at once from an Excel or CSV file (no manual editing), with the
 * federation's columns: number, name, league, gender, RK_POINTS and category, found by their
 * header in any order. Each category of the file goes to one of the tournament's categories
 * (or isn't imported): categories never mix. IND marks the individual event; DB (doubles) and
 * DX (mixed doubles) hold the label shared by the two players of a pair ("DM1", "DX2"), and the
 * pairs they form are made on import. Rows that play nothing of the tournament are skipped;
 * TEAM is ignored.
 */
export function ImportParticipantsModal({
  open,
  onClose,
  categories,
  players: registered,
  onPreview,
  onImport,
}: ImportParticipantsModalProps) {
  const [downloading, setDownloading] = useState(false);
  const [rows, setRows] = useState<string[][] | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [categoryMap, setCategoryMap] = useState<CategoryMap>({});
  // The code written for each invalid code of the file: sent (codeMap) and as typed (drafts).
  const [codeMap, setCodeMap] = useState<CodeMap>({});
  const [codeDrafts, setCodeDrafts] = useState<Partial<Record<string, string>>>({});
  // Leagues of the file that are another one ("Carmen de viboral" → "El Carmen de Viboral").
  const [leagueMap, setLeagueMap] = useState<LeagueMap>({});
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [reading, setReading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const read = async (
    next: string[][],
    map: CategoryMap,
    codes: CodeMap,
    leagues: LeagueMap = leagueMap,
  ) => {
    setReading(true);
    setImportError(null);
    try {
      setPreview(await onPreview(next, map, codes, leagues));
    } catch (failure) {
      setImportError(failure instanceof Error ? failure.message : 'No se pudo leer el archivo.');
    } finally {
      setReading(false);
    }
  };

  const choose = async (file: File) => {
    setFileName(file.name);
    setPreview(null);
    setRows(null);
    setCategoryMap({});
    setCodeMap({});
    setCodeDrafts({});
    setLeagueMap({});
    setImportError(null);
    setReading(true);
    try {
      const fileRows = await readPlayerFile(file);
      setRows(fileRows);
      await read(fileRows, {}, {}, {});
    } catch (failure) {
      setImportError(failure instanceof Error ? failure.message : 'No se pudo leer el archivo.');
      setReading(false);
    }
  };

  /** Where a category of the file goes ("" = not chosen yet). */
  const assign = (fileCategory: string, value: string) => {
    if (!rows) return;
    const next: CategoryMap = Object.fromEntries(
      Object.entries(categoryMap).filter(([name]) => name !== fileCategory),
    );
    if (value !== '') next[fileCategory] = value === SKIP ? null : value;
    setCategoryMap(next);
    void read(rows, next, codeMap);
  };

  /** Sends the code typed for an invalid code of the file (empty = imported without code). */
  const applyCode = (fileCode: string) => {
    if (!rows) return;
    const written = (codeDrafts[fileCode] ?? '').trim().toUpperCase();
    if (written === (codeMap[fileCode] ?? '')) return;
    const next: CodeMap = Object.fromEntries(
      Object.entries(codeMap).filter(([code]) => code !== fileCode),
    );
    if (written !== '') next[fileCode] = written;
    setCodeMap(next);
    void read(rows, categoryMap, next);
  };

  /** Says which league a league of the file really is (null: a league of its own). */
  const joinLeague = (league: string, target: string | null) => {
    if (!rows) return;
    const next: LeagueMap = Object.fromEntries(
      Object.entries(leagueMap).filter(([name]) => name !== league),
    );
    if (target !== null) next[league] = target;
    setLeagueMap(next);
    void read(rows, categoryMap, codeMap, next);
  };

  const players = preview?.players ?? [];
  const errors = preview?.errors ?? [];
  const fileCategories = preview?.fileCategories ?? [];
  // The file's categories are only asked about when one isn't the tournament's (or was already
  // changed by hand): when each one goes to its namesake, there's nothing to decide.
  const askCategories =
    Object.keys(categoryMap).length > 0 ||
    fileCategories.some((category) => !category.assigned || category.target !== category.name);
  const badCodes = preview?.badCodes ?? [];
  // Unassigned categories and invalid codes are solved here (selects, code fields), not in the
  // file.
  const fileErrors = errors.filter(
    (error) => !error.startsWith('Elige a qué categoría') && !error.includes('(en lugar de «'),
  );
  // The notice about invalid codes is told by the code fields themselves.
  const notices = (preview?.notices ?? []).filter(
    (notice) => !notice.includes('escribe uno en su lugar'),
  );
  // Players already registered who get new categories (new X in the file).
  const updates = preview?.updates ?? [];
  const canImport =
    rows !== null &&
    players.length + updates.length > 0 &&
    errors.length === 0 &&
    !importing &&
    !reading;
  const importLabel = [
    players.length > 0 &&
      `${String(players.length)} ${players.length === 1 ? 'jugador nuevo' : 'jugadores nuevos'}`,
    updates.length > 0 &&
      `${String(updates.length)} ${updates.length === 1 ? 'categoría sumada' : 'con categorías nuevas'}`,
  ]
    .filter(Boolean)
    .join(' y ');
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Importar lista de jugadores"
      description="Sube el Excel (o CSV) de inscripciones: una fila por jugador."
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!canImport) return;
          setImporting(true);
          setImportError(null);
          onImport(rows, categoryMap, codeMap, leagueMap).then(onClose, (failure: unknown) => {
            setImporting(false);
            setImportError(failure instanceof ApiError ? failure.message : 'No se pudo importar.');
          });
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
            {fileName ?? 'Elige un archivo de Excel o CSV'}
          </span>
          <span className="text-xs text-neutral-500">
            .xlsx, .xls o .csv · se lee la primera hoja · máximo 2 MB
          </span>
          <input
            type="file"
            name="file"
            accept={PLAYER_FILE_ACCEPT}
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void choose(file);
              // Choosing the same file again (after fixing it) reads it again.
              event.target.value = '';
            }}
          />
        </label>

        <div className="rounded-xl border border-white/10 px-4 py-3 text-xs text-neutral-400">
          <p className="font-medium text-neutral-300">Columnas que se leen (por su título):</p>
          <p className="mt-1">
            <strong className="text-neutral-200">NUMBER</strong> (Nr.) ·{' '}
            <strong className="text-neutral-200">NOMBRE</strong> ·{' '}
            <strong className="text-neutral-200">LIGA</strong> (o CÓDIGO) ·{' '}
            <strong className="text-neutral-200">GÉNERO</strong> (F/M) ·{' '}
            <strong className="text-neutral-200">RK_POINTS</strong> (ranking) ·{' '}
            <strong className="text-neutral-200">CATEG o CATEGORÍA PROPIA DEL JUGADOR</strong> (su
            categoría por edad; JUVENIL = U15, PREJUVENIL = U13) ·{' '}
            <strong className="text-neutral-200">IND</strong> (X) ·{' '}
            <strong className="text-neutral-200">DB</strong> (pareja de dobles: DM1, DF1…) ·{' '}
            <strong className="text-neutral-200">DX</strong> (pareja de mixtos: DX1…) ·{' '}
            <strong className="text-neutral-200">TEAM</strong> (código del equipo) ·{' '}
            <strong className="text-neutral-200">
              SUB 11 … SUB 21 (o U11 … U21), Mayores, Libre
            </strong>{' '}
            (X: también juega esa categoría). Libre (integrado) no es Mayores: hombres y mujeres
            juegan juntos, solo en individual.
          </p>
          <p className="mt-1">
            Los que llevan la misma etiqueta en DB o DX forman pareja, y los del mismo código TEAM,
            equipo. Una fila sin X en IND se importa solo para lo que tenga en DB, DX o TEAM; si no
            juega nada, se omite.
          </p>
          <p className="mt-1">
            Se añaden a los ya inscritos (no se borra a nadie): los que ya están no se repiten, y si
            un Nr. ya está ocupado o falta, se usa el siguiente después del último.
          </p>
          <p className="mt-1">
            En la plantilla, la LIGA se elige de una lista (hoja «Ligas», donde puedes agregar las
            que falten) y el CÓDIGO se llena solo.
          </p>
        </div>

        {askCategories && (
          <fieldset className="rounded-xl border border-primary-500/30 bg-primary-500/5 px-4 py-3">
            <legend className="px-1 font-display text-sm font-medium text-neutral-200">
              Categorías del archivo
            </legend>
            <p className="text-xs text-neutral-400">
              Cada categoría juega aparte: elige a cuál del torneo va cada una (o «No importar»).
            </p>
            <ul className="mt-3 flex flex-col gap-2">
              {fileCategories.map((entry) => {
                const id = `import-category-${entry.name || 'none'}`;
                const value = !entry.assigned ? '' : (entry.target ?? SKIP);
                return (
                  <li key={entry.name} className="grid items-center gap-2 sm:grid-cols-[1fr_14rem]">
                    <label htmlFor={id} className="text-sm text-neutral-200">
                      <strong className="font-medium">{entry.name || 'Sin categoría'}</strong>{' '}
                      <span className="text-neutral-500">
                        ({entry.count} {entry.count === 1 ? 'jugador' : 'jugadores'})
                      </span>
                    </label>
                    <select
                      id={id}
                      value={value}
                      disabled={reading}
                      onChange={(event) => {
                        assign(entry.name, event.target.value);
                      }}
                      className={`h-9 w-full rounded-lg border bg-neutral-850 px-2 text-sm text-neutral-100 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30 focus:outline-none ${
                        entry.assigned ? 'border-neutral-700' : 'border-tertiary-500/60'
                      }`}
                    >
                      <option value="" disabled>
                        Elegir categoría…
                      </option>
                      {categories.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                      <option value={SKIP}>No importar</option>
                    </select>
                  </li>
                );
              })}
            </ul>
            {preview && preview.skippedByCategory > 0 && (
              <p className="mt-2 text-xs text-neutral-500">
                {preview.skippedByCategory}{' '}
                {preview.skippedByCategory === 1
                  ? 'jugador no se importa'
                  : 'jugadores no se importan'}{' '}
                (categorías marcadas «No importar»).
              </p>
            )}
          </fieldset>
        )}

        {preview?.leagues && (
          <ImportLeagues
            leagues={preview.leagues}
            registered={preview.registeredLeagues ?? []}
            disabled={reading}
            onChange={joinLeague}
          />
        )}

        {badCodes.length > 0 && (
          <fieldset className="rounded-xl border border-primary-500/30 bg-primary-500/5 px-4 py-3">
            <legend className="px-1 font-display text-sm font-medium text-neutral-200">
              Códigos de liga
            </legend>
            <p className="text-xs text-neutral-400">
              Estos códigos del archivo no son válidos (hasta {MAX_CODE_LENGTH} letras o números,
              sin espacios). Escribe el código que llevan; vacío, se importan sin código y la liga
              conserva su nombre.
            </p>
            <ul className="mt-3 flex flex-col gap-2">
              {badCodes.map((entry) => {
                const id = `import-code-${entry.code}`;
                // Written and sent, but not valid either.
                const wrong = codeMap[entry.code] !== undefined && entry.replacement === null;
                return (
                  <li key={entry.code} className="grid items-center gap-2 sm:grid-cols-[1fr_10rem]">
                    <label htmlFor={id} className="text-sm text-neutral-200">
                      <strong className="font-medium">{entry.code}</strong>{' '}
                      <span className="text-neutral-500">
                        ({entry.count} {entry.count === 1 ? 'jugador' : 'jugadores'})
                      </span>
                    </label>
                    <div>
                      <input
                        id={id}
                        value={codeDrafts[entry.code] ?? ''}
                        placeholder="Sin código"
                        maxLength={MAX_CODE_LENGTH}
                        autoComplete="off"
                        aria-invalid={wrong}
                        onChange={(event) => {
                          setCodeDrafts({
                            ...codeDrafts,
                            [entry.code]: event.target.value.toUpperCase(),
                          });
                        }}
                        onBlur={() => {
                          applyCode(entry.code);
                        }}
                        onKeyDown={(event) => {
                          // Enter applies the code instead of sending the form.
                          if (event.key !== 'Enter') return;
                          event.preventDefault();
                          applyCode(entry.code);
                        }}
                        className={`h-9 w-full rounded-lg border bg-neutral-850 px-2 text-sm text-neutral-100 uppercase focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30 focus:outline-none ${
                          wrong ? 'border-tertiary-500/60' : 'border-neutral-700'
                        }`}
                      />
                      {wrong && (
                        <p className="mt-1 text-xs text-tertiary-300">Solo letras o números.</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        )}

        {preview && players.length > 0 && errors.length === 0 && (
          <div
            role="status"
            className="rounded-xl border border-secondary-500/30 bg-secondary-500/10 px-4 py-3 text-sm text-secondary-200"
          >
            <p className="flex items-center gap-2 font-medium">
              <CircleCheck className="size-4 shrink-0" aria-hidden="true" />
              Se leyeron {players.length}{' '}
              {players.length === 1 ? 'jugador nuevo' : 'jugadores nuevos'}.
            </p>
            <p className="mt-1 pl-6 text-xs text-secondary-300">{categoriesSummary(preview)}</p>
          </div>
        )}

        {updates.length > 0 && errors.length === 0 && (
          <div
            role="status"
            className="rounded-xl border border-secondary-500/30 bg-secondary-500/10 px-4 py-3 text-sm text-secondary-200"
          >
            <p className="flex items-center gap-2 font-medium">
              <CircleCheck className="size-4 shrink-0" aria-hidden="true" />
              {updates.length === 1
                ? '1 jugador ya inscrito suma categorías o modalidades'
                : `${String(updates.length)} jugadores ya inscritos suman categorías o modalidades`}{' '}
              (nuevas X o etiquetas en el archivo).
            </p>
            <ul className="mt-2 flex max-h-40 flex-col gap-0.5 overflow-y-auto pl-6 text-xs text-secondary-300">
              {updates.map((update, index) => (
                <li key={update.playerId} {...staggered(index)}>
                  {update.name}: + {updateText(update)}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Pairs of doubles and mixed doubles the DB/DX labels form. */}
        {preview && preview.pairs.length > 0 && errors.length === 0 && (
          <div
            role="status"
            className="rounded-xl border border-secondary-500/30 bg-secondary-500/10 px-4 py-3 text-sm text-secondary-200"
          >
            <p className="flex items-center gap-2 font-medium">
              <CircleCheck className="size-4 shrink-0" aria-hidden="true" />
              {preview.pairs.length === 1
                ? 'Se forma 1 pareja'
                : `Se forman ${String(preview.pairs.length)} parejas`}{' '}
              con las etiquetas DB/DX.
            </p>
            <ul className="mt-2 flex max-h-40 flex-col gap-0.5 overflow-y-auto pl-6 text-xs text-secondary-300">
              {preview.pairs.map((pair, index) => (
                <li
                  key={`${pair.modality}-${pair.category}-${pair.names.join('/')}`}
                  {...staggered(index)}
                >
                  {pair.label} · {pair.modality} {pair.category}: {pair.names.join(' / ')}
                </li>
              ))}
            </ul>
          </div>
        )}

        {preview && preview.pairNotices.length > 0 && (
          <div className="rounded-xl border border-tertiary-500/40 bg-tertiary-500/10 px-4 py-3 text-sm text-tertiary-200">
            <p className="font-medium">
              Etiquetas sin pareja (no impiden importar; esas parejas se arman a mano en
              Participantes):
            </p>
            <ul className="mt-2 flex max-h-40 flex-col gap-1 overflow-y-auto text-xs">
              {preview.pairNotices.map((notice, index) => (
                <li key={notice} {...staggered(index, 'flex items-start gap-2')}>
                  <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  {notice}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Teams the TEAM codes form. */}
        {preview && preview.teams.length > 0 && errors.length === 0 && (
          <div
            role="status"
            className="rounded-xl border border-secondary-500/30 bg-secondary-500/10 px-4 py-3 text-sm text-secondary-200"
          >
            <p className="flex items-center gap-2 font-medium">
              <CircleCheck className="size-4 shrink-0" aria-hidden="true" />
              {preview.teams.length === 1
                ? 'Se forma 1 equipo'
                : `Se forman ${String(preview.teams.length)} equipos`}{' '}
              con los códigos TEAM.
            </p>
            <ul className="mt-2 flex max-h-40 flex-col gap-0.5 overflow-y-auto pl-6 text-xs text-secondary-300">
              {preview.teams.map((team, index) => (
                <li key={`${team.category}-${team.label}-${team.delegation}`} {...staggered(index)}>
                  {team.label} · {team.delegation} · Equipos {team.category}:{' '}
                  {team.names.join(', ')}
                </li>
              ))}
            </ul>
          </div>
        )}

        {preview && preview.teamNotices.length > 0 && (
          <div className="rounded-xl border border-tertiary-500/40 bg-tertiary-500/10 px-4 py-3 text-sm text-tertiary-200">
            <p className="font-medium">
              Códigos TEAM que no forman equipo (no impiden importar; esos equipos se arman a mano
              en Equipos):
            </p>
            <ul className="mt-2 flex max-h-40 flex-col gap-1 overflow-y-auto text-xs">
              {preview.teamNotices.map((notice, index) => (
                <li key={notice} {...staggered(index, 'flex items-start gap-2')}>
                  <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  {notice}
                </li>
              ))}
            </ul>
          </div>
        )}

        {preview && preview.skippedExisting > 0 && (
          <p className="flex items-start gap-2 text-xs text-neutral-400">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {preview.skippedExisting === 1
              ? '1 jugador ya estaba inscrito, sin cambios'
              : `${String(preview.skippedExisting)} jugadores ya estaban inscritos, sin cambios`}{' '}
            (mismo nombre y categoría, y las mismas X).
          </p>
        )}

        {notices.length > 0 && (
          <div className="rounded-xl border border-primary-500/30 bg-primary-500/10 px-4 py-3 text-sm text-primary-100">
            <p className="font-medium">Avisos (no impiden importar):</p>
            <ul className="mt-2 flex max-h-40 flex-col gap-1 overflow-y-auto text-xs">
              {notices.map((notice, index) => (
                <li key={notice} {...staggered(index, 'flex items-start gap-2')}>
                  <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  {notice}
                </li>
              ))}
            </ul>
          </div>
        )}

        {preview && preview.skipped > 0 && (
          <p className="flex items-start gap-2 text-xs text-neutral-400">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {preview.skipped === 1
              ? '1 fila no juega nada de este torneo y no se importa'
              : `${String(preview.skipped)} filas no juegan nada de este torneo y no se importan`}{' '}
            (sin X en IND, ni etiqueta DB/DX ni código TEAM de una modalidad que se juegue).
          </p>
        )}

        {fileErrors.length > 0 && (
          <div className="rounded-xl border border-tertiary-500/40 bg-tertiary-500/10 px-4 py-3 text-sm text-tertiary-200">
            <p className="font-medium">Corrige esto en el archivo y vuelve a elegirlo:</p>
            <ul className="mt-2 flex max-h-48 flex-col gap-1 overflow-y-auto">
              {fileErrors.map((error, index) => (
                <li key={error} {...staggered(index, 'flex items-start gap-2')}>
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  {error}
                </li>
              ))}
            </ul>
          </div>
        )}

        {importError && (
          <p role="alert" className="text-sm text-red-300">
            {importError}
          </p>
        )}

        <ConsentNote />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            disabled={downloading}
            onClick={() => {
              setDownloading(true);
              setImportError(null);
              downloadTemplate(templateLeagues(registered))
                .catch(() => {
                  setImportError('No se pudo descargar la plantilla.');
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
            <Button variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={!canImport}>
              {importing && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
              {importLabel ? `Importar: ${importLabel}` : 'Importar'}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
