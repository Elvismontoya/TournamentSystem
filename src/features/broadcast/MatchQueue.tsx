import { CalendarClock, PenLine, Play, RefreshCw, TriangleAlert } from 'lucide-react';
import { useId, useState } from 'react';
import type { LiveMatchInput } from '../../api/broadcast.ts';
import { Button } from '../../components/ui/Button.tsx';
import { Field, Input } from '../../components/ui/form.tsx';
import type { QueueItem } from './tableQueue.ts';

const dayFormat = new Intl.DateTimeFormat('es', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

/** "sáb 14 dic · 09:30", or what is known of it. */
function whenText(item: QueueItem): string | null {
  const day = item.date ? dayFormat.format(new Date(`${item.date}T00:00:00Z`)) : null;
  return [day, item.time].filter(Boolean).join(' · ') || null;
}

/**
 * The table's queue: the tournament's matches programmed on it, in order, to load one on air;
 * and a match written by hand (one outside the program, or with other names).
 */
export function MatchQueue({
  table,
  items,
  busy,
  onLoad,
  onRefresh,
  defaultBestOf,
}: {
  table: number;
  items: QueueItem[];
  busy: boolean;
  onLoad: (match: LiveMatchInput) => void;
  onRefresh: () => void;
  /** Sets of a match written by hand, unless chosen (the tournament's group matches). */
  defaultBestOf: number;
}) {
  const [writing, setWriting] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-sm font-semibold text-white">
          Programados en la mesa {table}
        </h2>
        <button
          type="button"
          onClick={onRefresh}
          title="Leer de nuevo la programación y los resultados del torneo"
          className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs text-neutral-400 transition-colors hover:bg-white/10 hover:text-white"
        >
          <RefreshCw className="size-3.5" aria-hidden="true" />
          Actualizar
        </button>
      </div>

      {items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-white/15 px-4 py-6 text-center text-sm text-neutral-400">
          No quedan partidos programados en esta mesa. Ponlos en Programación (mesa {table}) o
          escribe uno a mano.
        </p>
      ) : (
        <ol className="flex flex-col gap-2">
          {items.map((item, index) => {
            const when = whenText(item);
            const { input } = item;
            return (
              <li
                key={item.key}
                className={`flex items-center gap-3 rounded-2xl border px-3.5 py-3 ${
                  index === 0 ? 'border-primary-400/40 bg-primary-500/10' : 'border-white/10'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 text-[11px] text-neutral-400">
                    {index === 0 && (
                      <span className="font-semibold text-primary-200">Siguiente</span>
                    )}
                    {when && (
                      <span className="flex items-center gap-1">
                        <CalendarClock className="size-3" aria-hidden="true" />
                        {when}
                      </span>
                    )}
                    <span className="truncate">
                      {[input.competition, input.phase].filter(Boolean).join(' · ')}
                    </span>
                  </p>
                  {input.teams && (
                    <p className="mt-0.5 truncate text-xs text-neutral-300">
                      {input.teams[0]} vs {input.teams[1]} · {item.detail}
                    </p>
                  )}
                  <p className="mt-0.5 truncate text-sm text-neutral-100">
                    {input.players[0].join(' / ')} <span className="text-neutral-500">vs</span>{' '}
                    {input.players[1].join(' / ')}
                  </p>
                  {item.lineupPending && (
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-tertiary-300">
                      <TriangleAlert className="size-3" aria-hidden="true" />
                      Sin alineación: saldrán las letras de la planilla.
                    </p>
                  )}
                </div>
                <Button
                  variant={index === 0 ? 'primary' : 'outlined'}
                  disabled={busy}
                  className="shrink-0 px-3"
                  aria-label="Cargar al aire"
                  title="Cargar al aire"
                  onClick={() => {
                    onLoad(input);
                  }}
                >
                  <Play className="size-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Cargar</span>
                </Button>
              </li>
            );
          })}
        </ol>
      )}

      {writing ? (
        <ManualMatchForm
          defaultBestOf={defaultBestOf}
          busy={busy}
          onLoad={(match) => {
            onLoad(match);
            setWriting(false);
          }}
          onCancel={() => {
            setWriting(false);
          }}
        />
      ) : (
        <Button
          variant="ghost"
          className="self-start"
          onClick={() => {
            setWriting(true);
          }}
        >
          <PenLine className="size-4" aria-hidden="true" />
          Escribir partido a mano
        </Button>
      )}
    </div>
  );
}

const BEST_OF = [1, 3, 5, 7];

/** A match outside the program: its names written by hand. */
function ManualMatchForm({
  defaultBestOf,
  busy,
  onLoad,
  onCancel,
}: {
  defaultBestOf: number;
  busy: boolean;
  onLoad: (match: LiveMatchInput) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const [doubles, setDoubles] = useState(false);
  const [withTeams, setWithTeams] = useState(false);
  const [competition, setCompetition] = useState('');
  const [phase, setPhase] = useState('');
  const [names, setNames] = useState<[string, string, string, string]>(['', '', '', '']);
  const [teams, setTeams] = useState<[string, string]>(['', '']);
  const [bestOf, setBestOf] = useState(BEST_OF.includes(defaultBestOf) ? defaultBestOf : 5);

  const side = (index: 0 | 1): string[] =>
    (doubles ? [names[index * 2], names[index * 2 + 1]] : [names[index * 2]]).map((name) =>
      name.trim(),
    );
  const ready =
    [...side(0), ...side(1)].every((name) => name.length > 0) &&
    (!withTeams || teams.every((team) => team.trim().length > 0));

  const submit = (event: { preventDefault: () => void }) => {
    event.preventDefault();
    if (!ready) return;
    const teamNames: [string, string] = [teams[0].trim(), teams[1].trim()];
    onLoad({
      reference: null,
      competition: competition.trim(),
      phase: phase.trim(),
      players: [side(0), side(1)],
      delegations: null,
      // The encounter's global counts the matches loaded with the same two teams.
      encounter: withTeams ? `a mano|${teamNames[0]}|${teamNames[1]}` : null,
      teams: withTeams ? teamNames : null,
      bestOf,
      stage: 'grupos',
    });
  };

  const nameField = (index: number, label: string) => (
    <Field id={`${id}-name-${String(index)}`} label={label}>
      <Input
        id={`${id}-name-${String(index)}`}
        value={names[index]}
        maxLength={120}
        onChange={(event) => {
          const value = event.target.value;
          setNames((current) => {
            const next: [string, string, string, string] = [...current];
            next[index] = value;
            return next;
          });
        }}
      />
    </Field>
  );

  return (
    <form
      onSubmit={submit}
      className="flex animate-unfold flex-col gap-4 rounded-2xl border border-white/10 bg-neutral-950/50 p-4"
    >
      <p className="text-xs leading-relaxed text-neutral-400">
        Para un partido que no está en la programación: su marcador solo sale en la transmisión y su
        resultado no se guarda en el torneo.
      </p>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-neutral-300">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={doubles}
            onChange={(event) => {
              setDoubles(event.target.checked);
            }}
            className="size-4 accent-primary-500"
          />
          Dobles
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={withTeams}
            onChange={(event) => {
              setWithTeams(event.target.checked);
            }}
            className="size-4 accent-primary-500"
          />
          Partido de un encuentro de equipos
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field id={`${id}-competition`} label="Competencia">
          <Input
            id={`${id}-competition`}
            value={competition}
            maxLength={120}
            placeholder="U15 · Masculino"
            onChange={(event) => {
              setCompetition(event.target.value);
            }}
          />
        </Field>
        <Field id={`${id}-phase`} label="Fase">
          <Input
            id={`${id}-phase`}
            value={phase}
            maxLength={120}
            placeholder="Semifinal"
            onChange={(event) => {
              setPhase(event.target.value);
            }}
          />
        </Field>
      </div>

      {withTeams && (
        <div className="grid gap-3 sm:grid-cols-2">
          {([0, 1] as const).map((index) => (
            <Field
              key={index}
              id={`${id}-team-${String(index)}`}
              label={index === 0 ? 'Equipo del lado A' : 'Equipo del lado B'}
            >
              <Input
                id={`${id}-team-${String(index)}`}
                value={teams[index]}
                maxLength={120}
                onChange={(event) => {
                  const value = event.target.value;
                  setTeams((current) => (index === 0 ? [value, current[1]] : [current[0], value]));
                }}
              />
            </Field>
          ))}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-3">
          {nameField(0, doubles ? 'Lado A · jugador 1' : 'Lado A')}
          {doubles && nameField(1, 'Lado A · jugador 2')}
        </div>
        <div className="flex flex-col gap-3">
          {nameField(2, doubles ? 'Lado B · jugador 1' : 'Lado B')}
          {doubles && nameField(3, 'Lado B · jugador 2')}
        </div>
      </div>

      <fieldset>
        <legend className="font-display text-sm font-medium text-neutral-300">Al mejor de</legend>
        <div className="mt-1 flex gap-1.5">
          {BEST_OF.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={bestOf === value}
              onClick={() => {
                setBestOf(value);
              }}
              className={`h-10 min-w-12 rounded-full px-3 font-display text-sm font-semibold transition-colors ${
                bestOf === value
                  ? 'bg-primary-600 text-white'
                  : 'border border-white/15 text-neutral-300 hover:border-primary-400'
              }`}
            >
              {value}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!ready || busy}>
          <Play className="size-4" aria-hidden="true" />
          Cargar al aire
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
