import { ChevronDown, LoaderCircle, Lock } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { ApiError } from '../../api/client.ts';
import {
  teamSize,
  TEAM_SYSTEM_NAME,
  type EncounterGameView,
  type EncounterView,
  type MatchResult,
  type MatchSummary,
  type Pair,
  type Participant,
  type Player,
  type ScheduleTarget,
  type Scoring,
  type Team,
  type TeamSystem,
} from '../../api/types.ts';
import { useToast } from '../../components/toast/toastContext.ts';
import { Badge } from '../../components/ui/Badge.tsx';
import { delegationCodeOf } from '../participants/delegations.ts';
import type { Tournament } from '../tournament/useTournament.ts';
import { ScoreCard } from './ScoreCard.tsx';

// One encounter between two teams (Equipos): its score in matches, each captain's lineup
// (A, B, C / X, Y, Z), its doubles and (Copa olímpica) who plays «A o B» / «X o Y», entered by
// the referee from the scoresheet, and its five matches, each one entered like a single match
// (sets, W.O., cards). Who plays each match and who won come from the server.

/** What an encounter card does with the tournament. */
export type EncounterActions = Pick<
  Tournament,
  | 'setLineup'
  | 'setDoubles'
  | 'setChosen'
  | 'updateGameSet'
  | 'updateGameScore'
  | 'setGameWalkover'
  | 'setCards'
>;

const LETTERS: [readonly string[], readonly string[]] = [
  ['A', 'B', 'C'],
  ['X', 'Y', 'Z'],
];

const messageOf = (error: unknown) =>
  error instanceof ApiError ? error.message : 'Ocurrió un error inesperado.';

const selectClass =
  'h-9 min-w-0 flex-1 rounded-lg border border-white/10 bg-neutral-900 px-2 text-sm text-neutral-100 focus:border-primary-500 focus:outline-none disabled:opacity-50';

/** A small action button of the lineup forms. */
function SmallButton({
  children,
  onClick,
  disabled,
  tone = 'primary',
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  tone?: 'primary' | 'ghost';
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 font-display text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        tone === 'primary'
          ? 'bg-primary-600 text-white hover:bg-primary-500'
          : 'text-neutral-400 hover:bg-neutral-800 hover:text-white'
      }`}
    >
      {children}
    </button>
  );
}

/**
 * One team's lineup for the encounter (who plays at A, B, C) and its doubles. In the Olímpico
 * systems the doubles are C with A or with B; in Corbillon, any two of the team. In the Copa
 * olímpica, also who plays «A o B» (match 4) or «X o Y» (match 5): A or B (X or Y), as the
 * referee writes it on the scoresheet.
 */
function LineupEditor({
  team,
  side,
  system,
  lineup,
  doubles,
  chosen,
  readOnly,
  locked,
  onLineup,
  onDoubles,
  onChosen,
}: {
  team: Team;
  side: 0 | 1;
  system: TeamSystem;
  /** The lineup handed in (ids in position order), or null. */
  lineup: string[] | null;
  doubles: [string, string] | null;
  /** Copa olímpica: who plays «A o B» / «X o Y», or null. */
  chosen: string | null;
  readOnly: boolean;
  locked: boolean;
  onLineup: (players: string[] | null) => Promise<void>;
  onDoubles: (players: [string, string] | null) => Promise<void>;
  onChosen: (player: string | null) => Promise<void>;
}) {
  const { positions } = teamSize(system);
  const letters = LETTERS[side].slice(0, positions);
  const nameOf = (id: string) => team.members.find((member) => member.id === id)?.name ?? '—';
  const [draft, setDraft] = useState<string[]>(() =>
    letters.map((_, index) => lineup?.at(index) ?? ''),
  );
  const olympic = system !== 'corbillon';
  // Olímpico: whom C plays the doubles with (A's or B's id); Corbillon: the two players.
  const [partner, setPartner] = useState(() => {
    const third = lineup?.at(2);
    return doubles?.find((id) => id !== third) ?? '';
  });
  const [pair, setPair] = useState<[string, string]>(() => doubles ?? ['', '']);
  // Copa olímpica: match 4 is «A o B» – Z, match 5 is C – «X o Y».
  const choosing = system === 'olimpico';
  const [first, second] = LETTERS[side];
  const chosenLabel = `${first} o ${second}`;
  const chosenGame = side === 0 ? 4 : 5;
  const [choice, setChoice] = useState(() => chosen ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = (action: Promise<void>) => {
    setSaving(true);
    setError(null);
    action.then(
      () => {
        setSaving(false);
      },
      (failure: unknown) => {
        setSaving(false);
        setError(messageOf(failure));
      },
    );
  };

  if (readOnly || locked) {
    return (
      <div className="flex flex-col gap-1 text-sm">
        <p className="font-medium text-white">{team.name}</p>
        {lineup ? (
          <>
            <p className="text-neutral-300">
              {letters.map((letter, index) => (
                <span key={letter} className="mr-3 inline-block">
                  <span className="font-display font-bold text-primary-300">{letter}</span>{' '}
                  {nameOf(lineup[index] ?? '')}
                </span>
              ))}
            </p>
            <p className="text-xs text-neutral-400">
              Dobles: {doubles ? doubles.map(nameOf).join(' / ') : 'sin entregar'}
            </p>
            {choosing && (
              <p className="text-xs text-neutral-400">
                Partido {chosenGame} ({chosenLabel}): {chosen ? nameOf(chosen) : 'sin indicar'}
              </p>
            )}
          </>
        ) : (
          <p className="text-xs text-neutral-500 italic">Alineación sin entregar.</p>
        )}
      </div>
    );
  }

  const filled = draft.every((id) => id !== '');
  const distinct = new Set(draft).size === draft.length;
  const lineupChanged = draft.join('|') !== (lineup ?? []).join('|');
  const lineupProblem = filled && !distinct ? 'Un jugador está en dos posiciones.' : null;

  const third = lineup?.at(2);
  const newDoubles: [string, string] | null = olympic
    ? third !== undefined && partner !== ''
      ? [third, partner]
      : null
    : pair[0] !== '' && pair[1] !== '' && pair[0] !== pair[1]
      ? pair
      : null;
  const doublesChanged = (newDoubles ?? []).join('|') !== (doubles ?? []).join('|');

  return (
    <div className="flex flex-col gap-3">
      <p className="font-medium text-white">
        {team.name}
        <span className="ml-2 text-xs font-normal text-neutral-500">
          {lineup ? 'Alineación entregada' : 'Sin alineación'}
        </span>
      </p>
      <div className="flex flex-col gap-2">
        {letters.map((letter, index) => (
          <label key={letter} className="flex items-center gap-2">
            <span className="w-5 font-display font-bold text-primary-300">{letter}</span>
            <select
              value={draft[index] ?? ''}
              disabled={saving}
              aria-label={`${team.name}: jugador en ${letter}`}
              onChange={(event) => {
                const value = event.target.value;
                setDraft((current) => current.map((id, slot) => (slot === index ? value : id)));
              }}
              className={selectClass}
            >
              <option value="">Elegir…</option>
              {team.members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.bib} · {member.name}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <SmallButton
          disabled={saving || !filled || !distinct || !lineupChanged}
          onClick={() => {
            run(onLineup(draft));
          }}
        >
          {saving && <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />}
          {lineup ? 'Cambiar alineación' : 'Guardar alineación'}
        </SmallButton>
        {lineup && (
          <SmallButton
            tone="ghost"
            disabled={saving}
            onClick={() => {
              run(onLineup(null));
            }}
          >
            Quitar
          </SmallButton>
        )}
      </div>
      {lineupProblem && <p className="text-xs text-red-300">{lineupProblem}</p>}

      <div className="flex flex-col gap-2 border-t border-white/5 pt-3">
        <p className="text-xs text-neutral-400">
          Dobles
          {olympic
            ? ` (${LETTERS[side][2] ?? ''} con ${LETTERS[side][0] ?? ''} o con ${LETTERS[side][1] ?? ''})`
            : ''}
          {doubles ? `: ${doubles.map(nameOf).join(' / ')}` : ': sin entregar'}
        </p>
        {!lineup ? (
          <p className="text-xs text-neutral-500 italic">Primero guarda la alineación.</p>
        ) : olympic ? (
          <label className="flex items-center gap-2 text-sm text-neutral-300">
            <span className="shrink-0">
              {nameOf(third ?? '')} ({LETTERS[side][2]}) con
            </span>
            <select
              value={partner}
              disabled={saving}
              aria-label={`${team.name}: compañero de dobles de ${LETTERS[side][2] ?? ''}`}
              onChange={(event) => {
                setPartner(event.target.value);
              }}
              className={selectClass}
            >
              <option value="">Elegir…</option>
              {lineup.slice(0, 2).map((id, index) => (
                <option key={id} value={id}>
                  {LETTERS[side][index]} · {nameOf(id)}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <div className="flex gap-2">
            {([0, 1] as const).map((index) => (
              <select
                key={index}
                value={pair[index]}
                disabled={saving}
                aria-label={`${team.name}: jugador ${String(index + 1)} de dobles`}
                onChange={(event) => {
                  const value = event.target.value;
                  setPair((current) => (index === 0 ? [value, current[1]] : [current[0], value]));
                }}
                className={selectClass}
              >
                <option value="">Elegir…</option>
                {team.members.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.bib} · {member.name}
                  </option>
                ))}
              </select>
            ))}
          </div>
        )}
        {lineup && (
          <div className="flex flex-wrap items-center gap-2">
            <SmallButton
              disabled={saving || newDoubles === null || !doublesChanged}
              onClick={() => {
                if (newDoubles) run(onDoubles(newDoubles));
              }}
            >
              {doubles ? 'Cambiar dobles' : 'Guardar dobles'}
            </SmallButton>
            {doubles && (
              <SmallButton
                tone="ghost"
                disabled={saving}
                onClick={() => {
                  run(onDoubles(null));
                }}
              >
                Quitar
              </SmallButton>
            )}
          </div>
        )}
      </div>

      {choosing && (
        <div className="flex flex-col gap-2 border-t border-white/5 pt-3">
          <p className="text-xs text-neutral-400">
            Partido {chosenGame} ({chosenLabel}){chosen ? `: ${nameOf(chosen)}` : ': sin indicar'}
          </p>
          {!lineup ? (
            <p className="text-xs text-neutral-500 italic">Primero guarda la alineación.</p>
          ) : (
            <>
              <select
                value={choice}
                disabled={saving}
                aria-label={`${team.name}: quién juega ${chosenLabel} en el partido ${String(chosenGame)}`}
                onChange={(event) => {
                  setChoice(event.target.value);
                }}
                className={selectClass}
              >
                <option value="">Elegir…</option>
                {lineup.slice(0, 2).map((id, index) => (
                  <option key={id} value={id}>
                    {LETTERS[side][index]} · {nameOf(id)}
                  </option>
                ))}
              </select>
              <div className="flex flex-wrap items-center gap-2">
                <SmallButton
                  disabled={saving || choice === '' || choice === (chosen ?? '')}
                  onClick={() => {
                    run(onChosen(choice));
                  }}
                >
                  {chosen ? 'Cambiar' : 'Guardar'}
                </SmallButton>
                {chosen && (
                  <SmallButton
                    tone="ghost"
                    disabled={saving}
                    onClick={() => {
                      run(onChosen(null));
                    }}
                  >
                    Quitar
                  </SmallButton>
                )}
              </div>
            </>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="text-xs font-medium text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}

/** What tells who plays a match: the lineup, and its doubles or its «A o B» / «X o Y». */
function waitingText(game: EncounterGameView): string {
  if (game.doubles) return 'alineación y dobles';
  const chosen = game.labels.find((label) => label.includes(' o '));
  return chosen ? `alineación y quién juega ${chosen}` : 'alineación';
}

/** "Ana Pérez" or "Ana Pérez / Eva Gil", or null while not known. */
function sideParticipant(
  ids: string[] | null,
  members: Map<string, Player>,
  team: Team,
): Participant | null {
  if (!ids) return null;
  const players = ids.flatMap((id) => {
    const player = members.get(id);
    return player ? [player] : [];
  });
  if (players.length !== ids.length) return null;
  const first = players.at(0);
  const second = players.at(1);
  if (!first) return null;
  if (!second) return first;
  const pair: Pair = {
    id: ids.join('+'),
    modality: 'Dobles',
    category: team.category,
    label: null,
    members: [first, second],
  };
  return pair;
}

/** One line per match of the encounter: who plays it and how it ended. */
function GamesSummary({
  games,
  teams,
  members,
}: {
  games: EncounterGameView[];
  teams: readonly [Team, Team];
  members: Map<string, Player>;
}) {
  const nameOf = (ids: string[] | null) =>
    ids?.map((id) => members.get(id)?.name ?? '—').join(' / ') ?? '—';
  return (
    <ol className="mt-3 flex flex-col divide-y divide-white/5 text-xs">
      {games.map((game) => {
        const { summary } = game;
        return (
          <li key={game.index} className="flex items-center gap-2 py-1.5">
            <span className="w-4 shrink-0 text-right font-display text-neutral-500">
              {game.index + 1}
            </span>
            <span className="w-24 shrink-0 truncate font-display font-semibold text-primary-300">
              {game.labels[0]} – {game.labels[1]}
            </span>
            {game.skipped ? (
              <span className="text-neutral-600 italic">No se juega</span>
            ) : (
              <span className="min-w-0 flex-1 truncate text-neutral-300">
                <span className={summary.winner === 0 ? 'font-semibold text-white' : ''}>
                  {game.players[0] ? nameOf(game.players[0]) : `(${teams[0].name})`}
                </span>{' '}
                <span className="text-neutral-600">vs</span>{' '}
                <span className={summary.winner === 1 ? 'font-semibold text-white' : ''}>
                  {game.players[1] ? nameOf(game.players[1]) : `(${teams[1].name})`}
                </span>
              </span>
            )}
            {summary.started && !game.skipped && (
              <span className="ml-auto shrink-0 font-display font-semibold text-neutral-200 tabular-nums">
                {summary.walkover
                  ? 'W.O.'
                  : `${String(summary.sets[0])}-${String(summary.sets[1])}`}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

interface EncounterCardProps {
  /** Left part of the top row (match ID, schedule, print link…). */
  header: ReactNode;
  /** Screen reader caption ("Encuentro 1-2 del grupo 3"). */
  caption: string;
  teams: readonly [Team, Team];
  /** Shown before each team's name (e.g. its number inside the group). */
  badges?: readonly [ReactNode, ReactNode];
  match: { result: MatchResult; summary: MatchSummary; encounter: EncounterView };
  /** Which encounter (for the API). */
  target: ScheduleTarget;
  scoring: Scoring;
  /** What a whole team's walkover means with the current rules. */
  walkoverText: string;
  /** When set, the encounter is read-only and this explains why. */
  lockedReason?: string;
  /** Not the organizer: everything is shown, nothing editable. */
  readOnly: boolean;
  /** A player's Nr. being searched: highlighted where it shows. */
  highlightBib?: number | null;
  actions: EncounterActions;
  /** A whole team didn't show up (it loses 3-0); null undoes it. */
  onTeamWalkover: (absent: 0 | 1 | null) => void;
}

/**
 * An encounter between two teams: the score in matches (and sets) and the list of its five
 * matches; opened, each captain's lineup and doubles, and each match to enter.
 */
export function EncounterCard({
  header,
  caption,
  teams,
  badges,
  match,
  target,
  scoring,
  walkoverText,
  lockedReason,
  readOnly,
  highlightBib = null,
  actions,
  onTeamWalkover,
}: EncounterCardProps) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [choosingWalkover, setChoosingWalkover] = useState(false);
  const { summary, encounter } = match;
  const locked = lockedReason !== undefined;
  const members = new Map(
    teams.flatMap((team) => team.members.map((member) => [member.id, member] as const)),
  );
  const subSets = summary.subSets ?? [0, 0];

  let status = <Badge>Pendiente</Badge>;
  if (summary.walkover) status = <Badge tone="tertiary">W.O.</Badge>;
  else if (summary.finished) status = <Badge tone="secondary">Finalizado</Badge>;
  else if (summary.started) status = <Badge tone="tertiary">En juego</Badge>;

  const missingLineup = teams.filter((_, side) => !encounter.lineup.players[side]);

  return (
    <li
      className={`rounded-3xl border border-white/10 bg-neutral-900/45 p-4 ${open ? 'xl:col-span-2' : ''}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">{header}</div>
        <div className="flex items-center gap-2">
          {readOnly ? null : locked ? (
            <span title={lockedReason} className="text-neutral-500">
              <Lock className="size-4" aria-hidden="true" />
              <span className="sr-only">{lockedReason}</span>
            </span>
          ) : summary.walkover ? (
            <button
              type="button"
              onClick={() => {
                onTeamWalkover(null);
              }}
              className="rounded-md px-2 py-0.5 text-xs font-medium text-neutral-400 hover:bg-neutral-800 hover:text-white"
            >
              Deshacer W.O.
            </button>
          ) : (
            <button
              type="button"
              aria-expanded={choosingWalkover}
              onClick={() => {
                setChoosingWalkover((current) => !current);
              }}
              title="Registrar que un equipo no se presentó"
              className="rounded-md border border-neutral-700 px-2 py-0.5 font-display text-xs font-semibold text-neutral-300 hover:border-tertiary-500/60 hover:text-tertiary-300"
            >
              W.O.
            </button>
          )}
          {status}
        </div>
      </div>

      {choosingWalkover && !summary.walkover && !locked && !readOnly && (
        <div className="mt-3 rounded-xl border border-tertiary-500/40 bg-tertiary-500/10 p-3">
          <p className="text-sm font-medium text-tertiary-200">¿Qué equipo no se presentó?</p>
          <p className="mt-0.5 text-xs text-neutral-400">{walkoverText}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {teams.map((team, side) => (
              <button
                key={team.id}
                type="button"
                onClick={() => {
                  onTeamWalkover(side === 0 ? 0 : 1);
                  setChoosingWalkover(false);
                }}
                className="rounded-lg border border-tertiary-500/50 px-3 py-1.5 text-sm text-neutral-100 hover:bg-tertiary-500/20"
              >
                {team.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setChoosingWalkover(false);
              }}
              className="rounded-lg px-3 py-1.5 text-sm text-neutral-400 hover:text-white"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* The score in matches won (the encounter ends at 3). */}
      <table className="mt-3 w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">Equipo</th>
            <th scope="col">Sets</th>
            <th scope="col">Partidos ganados</th>
          </tr>
        </thead>
        <tbody>
          {teams.map((team, side) => {
            const winner = summary.winner === side;
            return (
              <tr key={team.id}>
                <th scope="row" className="py-1 pr-2 text-left font-normal">
                  <span className="flex items-center gap-2">
                    {badges?.[side]}
                    <span className="flex min-w-0 flex-col leading-tight">
                      <span
                        className={`truncate ${winner ? 'font-semibold text-white' : 'text-neutral-200'}`}
                      >
                        {team.name}
                      </span>
                      <span className="truncate text-xs text-neutral-500">
                        {delegationCodeOf(team)}
                      </span>
                    </span>
                    {summary.walkover && (
                      <span
                        className={`text-xs font-medium ${winner ? 'text-secondary-400' : 'text-tertiary-300'}`}
                      >
                        {winner ? 'Gana por W.O.' : 'No se presentó'}
                      </span>
                    )}
                  </span>
                </th>
                <td className="w-16 py-1 text-right text-xs text-neutral-500 tabular-nums">
                  {summary.started && !summary.walkover ? `${String(subSets[side])} sets` : ''}
                </td>
                <td
                  className={`w-10 py-1 pl-2 text-right font-display text-xl font-bold tabular-nums ${
                    winner ? 'text-white' : 'text-neutral-500'
                  }`}
                >
                  {summary.sets[side]}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {!summary.walkover && (
        <GamesSummary games={encounter.games} teams={teams} members={members} />
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-neutral-500">
          {TEAM_SYSTEM_NAME[encounter.system]}
          {missingLineup.length > 0 && !summary.walkover
            ? ` · falta la alineación de ${missingLineup.map((team) => team.name).join(' y ')}`
            : ''}
        </p>
        {!summary.walkover && (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => {
              setOpen((current) => !current);
            }}
            className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-primary-300 hover:bg-neutral-800 hover:text-primary-200"
          >
            <ChevronDown
              className={`size-3.5 transition-transform ${open ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
            {open ? 'Cerrar' : readOnly ? 'Ver encuentro' : 'Cargar encuentro'}
          </button>
        )}
      </div>

      {open && !summary.walkover && (
        <div className="mt-3 flex animate-unfold flex-col gap-4 border-t border-white/10 pt-4">
          <section aria-label="Alineaciones" className="grid gap-4 md:grid-cols-2">
            {teams.map((team, index) => {
              const side = index === 0 ? 0 : 1;
              const lineup = encounter.lineup.players[side];
              const doubles = encounter.lineup.doubles[side];
              const chosen = encounter.lineup.chosen[side];
              return (
                <div
                  key={`${team.id}-${lineup?.join('|') ?? ''}-${doubles?.join('|') ?? ''}-${chosen ?? ''}`}
                  className="rounded-2xl border border-white/10 bg-neutral-950/30 p-3"
                >
                  <LineupEditor
                    team={team}
                    side={side}
                    system={encounter.system}
                    lineup={lineup}
                    doubles={doubles}
                    chosen={chosen}
                    readOnly={readOnly}
                    locked={locked}
                    onLineup={(players) => actions.setLineup(target, side, players)}
                    onDoubles={(players) => actions.setDoubles(target, side, players)}
                    onChosen={(player) => actions.setChosen(target, side, player)}
                  />
                </div>
              );
            })}
          </section>

          <ol className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {encounter.games.map((game) => {
              const sides = [
                sideParticipant(game.players[0], members, teams[0]),
                sideParticipant(game.players[1], members, teams[1]),
              ] as const;
              const [home, away] = sides;
              const title = `Partido ${String(game.index + 1)} · ${game.labels[0]} – ${game.labels[1]}`;
              if (game.skipped || !home || !away) {
                const waiting = teams.filter((_, side) => !sides[side]);
                return (
                  <li
                    key={game.index}
                    className="rounded-3xl border border-dashed border-white/10 px-4 py-3 text-sm"
                  >
                    <p className="font-display font-semibold text-neutral-300">{title}</p>
                    <p className="mt-1 text-xs text-neutral-500">
                      {game.skipped
                        ? 'No se juega: el encuentro ya se decidió.'
                        : `Falta saber quién juega por ${waiting.map((team) => team.name).join(' y ')} (${waitingText(game)}).`}
                    </p>
                  </li>
                );
              }
              return (
                <ScoreCard
                  key={game.index}
                  highlightBib={highlightBib}
                  header={
                    <span className="rounded-md bg-primary-500/15 px-2 py-0.5 font-display text-sm font-bold text-primary-300">
                      {title}
                    </span>
                  }
                  caption={`${caption}: ${title}`}
                  sides={[
                    {
                      player: home,
                      badge: (
                        <span className="font-display text-xs font-bold text-primary-300">
                          {game.labels[0]}
                        </span>
                      ),
                    },
                    {
                      player: away,
                      badge: (
                        <span className="font-display text-xs font-bold text-primary-300">
                          {game.labels[1]}
                        </span>
                      ),
                    },
                  ]}
                  match={game}
                  walkoverText="Pierde este partido; el encuentro sigue con los demás."
                  lockedReason={lockedReason}
                  readOnly={readOnly}
                  scoring={scoring}
                  onSet={(setIndex, side, value) => {
                    actions.updateGameSet(target, game.index, setIndex, side, value);
                  }}
                  onScore={(side, value) => {
                    actions.updateGameScore(target, game.index, side, value);
                  }}
                  onWalkover={(absent) => {
                    actions.setGameWalkover(target, game.index, absent);
                  }}
                  cards={game.cards}
                  onCards={(side, cards) => {
                    actions.setCards(target, side, cards, game.index).catch((error: unknown) => {
                      toast.error('No se pudieron guardar las tarjetas', messageOf(error));
                    });
                  }}
                />
              );
            })}
          </ol>
        </div>
      )}
      {lockedReason && !readOnly && <p className="mt-2 text-xs text-neutral-500">{lockedReason}</p>}
    </li>
  );
}
