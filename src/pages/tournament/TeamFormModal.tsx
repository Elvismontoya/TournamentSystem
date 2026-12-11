import { LoaderCircle, UsersRound } from 'lucide-react';
import { useId, useState, type SyntheticEvent } from 'react';
import { ApiError } from '../../api/client.ts';
import {
  teamSize,
  TEAM_SYSTEM_NAME,
  type Player,
  type Team,
  type TeamSystem,
} from '../../api/types.ts';
import { Modal } from '../../components/Modal.tsx';
import { useToast } from '../../components/toast/toastContext.ts';
import { Button } from '../../components/ui/Button.tsx';
import { Field } from '../../components/ui/form.tsx';
import { categoryAge } from '../../features/participants/pairs.ts';
import { PlayerSearch } from '../../features/participants/PlayerSearch.tsx';
import { detailsOf, isNumber, searchPlayers } from '../../features/participants/searchPlayers.ts';
import {
  lowestTeamCategory,
  teamCompetitionName,
  teamProblem,
} from '../../features/participants/teams.ts';

interface TeamFormModalProps {
  /** The team being changed; absent to form a new one. */
  team?: Team;
  /** How the tournament's encounters are played (how many players a team has). */
  system: TeamSystem;
  /** The tournament's categories (to choose the team's). */
  categories: string[];
  /** Category of the competition shown: a new team's, unless a player is older. */
  defaultCategory: string;
  /** The team is in its groups: it can replace players, not change its competition. */
  locked?: boolean;
  /** Every registered player (found by name or Nr.). */
  players: Player[];
  /** Every team of the tournament (a player plays in one team). */
  teams: Team[];
  onClose: () => void;
  /** Saves on the server (the category only when chosen); rejects with ApiError. */
  onSave: (playerIds: string[], category: string | undefined) => Promise<void>;
}

/** The older of two categories. */
const older = (a: string, b: string) => (categoryAge(b) > categoryAge(a) ? b : a);

/**
 * Forms a team by hand (its players, found by name or Nr., and its category), or changes one:
 * its players and/or the category. All men or all women; the category is any of the
 * tournament's, never younger than its oldest player's own one. The server checks it again.
 */
export function TeamFormModal({
  team,
  system,
  categories,
  defaultCategory,
  locked = false,
  players,
  teams,
  onClose,
  onSave,
}: TeamFormModalProps) {
  const toast = useToast();
  const idPrefix = useId();
  const { min, max } = teamSize(system);
  const slots = Array.from({ length: max }, (_, index) => index);
  // What is typed in each box, and the player chosen from its list (null while typing).
  const [texts, setTexts] = useState<string[]>(() =>
    slots.map((index) => team?.members[index]?.name ?? ''),
  );
  const [picked, setPicked] = useState<(string | null)[]>(() =>
    slots.map((index) => team?.members[index]?.id ?? null),
  );
  // The category chosen in the list; null while not touched (it follows the players).
  const [chosenCategory, setChosenCategory] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** The player of a box: the one picked in its list, or the one with the Nr. typed. */
  const playerOf = (index: number): Player | undefined => {
    const id = picked[index] ?? null;
    if (id !== null) return players.find((player) => player.id === id);
    const text = (texts[index] ?? '').trim();
    return isNumber(text) ? players.find((player) => player.bib === Number(text)) : undefined;
  };
  const chosen = slots.map(playerOf);
  const members = chosen.filter((player): player is Player => player !== undefined);
  /** The team a player already plays in (other than the one being edited). */
  const otherTeamOf = (player: Player) =>
    teams.find(
      (candidate) =>
        candidate.id !== team?.id && candidate.members.some((member) => member.id === player.id),
    );

  /** Why a player can't go in a box (shown in its list), or null. */
  const reasonOf =
    (index: number) =>
    (player: Player): string | null => {
      if (chosen.some((other, slot) => slot !== index && other?.id === player.id)) {
        return 'Ya está en el equipo.';
      }
      if (player.category === null) return 'No tiene categoría: elígela primero.';
      const other = otherTeamOf(player);
      if (other) return `Ya juega en el equipo ${other.name}.`;
      if (player.gender === null) return 'Falta su género (F o M).';
      const teammate = chosen.find((other, slot) => slot !== index && other?.gender != null);
      if (teammate && teammate.gender !== player.gender) {
        return 'Otro género: un equipo es de hombres o de mujeres.';
      }
      return null;
    };

  const problemOf = (index: number): string | undefined => {
    const text = (texts[index] ?? '').trim();
    if (text === '') return undefined;
    const player = chosen[index];
    if (!player) {
      if (isNumber(text)) return `No hay ningún jugador con el Nr. ${text}.`;
      return searchPlayers(players, text).length === 0
        ? `Nadie con «${text}» en la lista de inscritos.`
        : undefined;
    }
    if (chosen.findIndex((other) => other?.id === player.id) !== index) {
      return `${player.name} ya está en el equipo.`;
    }
    if (player.category === null) return `${player.name} no tiene categoría: elígela primero.`;
    const other = otherTeamOf(player);
    if (other) return `${player.name} ya juega en el equipo ${other.name}.`;
    return undefined;
  };
  const problems = slots.map(problemOf);
  // A box with text but no player chosen yet.
  const pending = slots.some((index) => (texts[index] ?? '').trim() !== '' && !chosen[index]);
  const lowest = members.length > 0 ? lowestTeamCategory(members) : null;
  // Untouched: the team's own category (or the competition's), raised to the oldest player's.
  const base = team?.category ?? defaultCategory;
  const category = chosenCategory ?? (lowest ? older(base, lowest) : base);

  /** What is wrong with the players together, or null. */
  const togetherProblem = (): string | null => {
    if (members.length === 0) return null;
    if (new Set(members.map((player) => player.id)).size !== members.length) return null;
    if (members.length < min) return null;
    const problem = teamProblem(system, members);
    if (problem) return problem;
    if (lowest && categoryAge(category) < categoryAge(lowest)) {
      const oldest = members.find((player) => player.category === lowest);
      return `${oldest?.name ?? 'Un jugador'} es ${lowest}: el equipo no puede jugar ${category} (nadie juega en una categoría menor que la suya).`;
    }
    if (locked && team && category !== team.category) {
      return `Con ese cambio el equipo tendría que jugar ${category}, pero ya está en los grupos de ${team.category}.`;
    }
    return null;
  };
  const together = togetherProblem();
  const ready =
    members.length >= min && !pending && problems.every((problem) => !problem) && !together;
  const unchanged =
    team !== undefined &&
    members.length === team.members.length &&
    members.every((player, index) => player.id === team.members[index]?.id) &&
    category === team.category;
  const playsIn = members.length > 0 ? teamCompetitionName({ category, members }) : null;

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    if (!ready) return;
    setSaving(true);
    setError(null);
    try {
      // A change sends the category only when chosen (otherwise the server keeps it).
      await onSave(
        members.map((player) => player.id),
        team && chosenCategory === null ? undefined : category,
      );
      toast.success(
        team ? 'Equipo actualizado' : 'Equipo armado',
        `${members.map((player) => player.name).join(', ')} · ${playsIn ?? 'Equipos'}.`,
      );
      onClose();
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'Ocurrió un error inesperado.');
      setSaving(false);
    }
  };

  const categoryId = `${idPrefix}-category`;
  const sizeText = min === max ? String(min) : `${String(min)} a ${String(max)}`;
  return (
    <Modal
      open
      onClose={() => {
        if (!saving) onClose();
      }}
      title={team ? `Editar ${team.name}` : 'Armar equipo'}
      description={
        team
          ? `${teamCompetitionName(team)}. Cambia sus jugadores (búscalos por nombre o Nr.) o la categoría.`
          : `${TEAM_SYSTEM_NAME[system]}: de ${sizeText} jugadores, todos hombres o todas mujeres. Búscalos por nombre, liga o Nr. y elige la categoría donde juegan. El equipo toma el nombre de su delegación.`
      }
    >
      <form
        onSubmit={(event) => {
          void submit(event);
        }}
        className="flex flex-col gap-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {slots.map((index) => {
            const id = `${idPrefix}-player-${String(index)}`;
            const player = chosen[index];
            const problem = problems[index];
            const text = texts[index] ?? '';
            const typing = !player && text.trim() !== '';
            return (
              <Field
                key={index}
                id={id}
                label={`Jugador ${String(index + 1)}`}
                required={index < min}
                error={problem}
                hint={
                  player
                    ? `Nr. ${String(player.bib)} · ${detailsOf(player)}`
                    : typing
                      ? 'Elige al jugador en la lista.'
                      : index < min
                        ? 'Escribe su nombre, su liga o su Nr.'
                        : 'Opcional.'
                }
              >
                <PlayerSearch
                  id={id}
                  text={text}
                  picked={picked[index] !== null}
                  players={players}
                  reasonOf={reasonOf(index)}
                  invalid={problem !== undefined}
                  describedBy={problem ? `${id}-error` : `${id}-hint`}
                  onText={(value) => {
                    setTexts((current) =>
                      current.map((old, slot) => (slot === index ? value : old)),
                    );
                    setPicked((current) =>
                      current.map((old, slot) => (slot === index ? null : old)),
                    );
                    setError(null);
                  }}
                  onPick={(found) => {
                    setTexts((current) =>
                      current.map((old, slot) => (slot === index ? found.name : old)),
                    );
                    setPicked((current) =>
                      current.map((old, slot) => (slot === index ? found.id : old)),
                    );
                    setError(null);
                  }}
                />
              </Field>
            );
          })}
        </div>

        <Field
          id={categoryId}
          label="Categoría del equipo"
          required
          hint={
            locked
              ? 'Ya está en sus grupos: no cambia de categoría (vuelve a sortear para moverlo).'
              : 'La de sus jugadores o una mayor: nadie juega en una categoría menor que la propia.'
          }
        >
          <select
            id={categoryId}
            value={category}
            disabled={locked}
            aria-describedby={`${categoryId}-hint`}
            onChange={(event) => {
              setChosenCategory(event.target.value);
              setError(null);
            }}
            className="mt-1.5 h-11 w-full rounded-lg border border-white/10 bg-neutral-900 px-3 text-sm text-neutral-100 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30 focus:outline-none disabled:opacity-50"
          >
            {categories.map((name) => (
              <option
                key={name}
                value={name}
                disabled={lowest !== null && categoryAge(name) < categoryAge(lowest)}
              >
                {name}
              </option>
            ))}
          </select>
        </Field>

        {playsIn && members.length >= min && !together && (
          <p className="text-sm text-neutral-300">
            Juega en <span className="font-medium text-white">{playsIn}</span>.
          </p>
        )}

        {(together ?? error) && (
          <p
            role="alert"
            className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
          >
            {together ?? error}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outlined" disabled={saving} onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={!ready || unchanged || saving}>
            {saving ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <UsersRound className="size-4" aria-hidden="true" />
            )}
            {team ? 'Guardar' : 'Armar equipo'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
