import {
  Info,
  LoaderCircle,
  Lock,
  Pencil,
  Tags,
  Trash2,
  TriangleAlert,
  UsersRound,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Navigate, useOutletContext } from 'react-router-dom';
import { ApiError } from '../../api/client.ts';
import {
  isTeamCompetition,
  participantRanking,
  teamSize,
  TEAM_SYSTEM_NAME,
  type Division,
  type Player,
  type Team,
} from '../../api/types.ts';
import { Modal } from '../../components/Modal.tsx';
import { useToast } from '../../components/toast/toastContext.ts';
import { Button } from '../../components/ui/Button.tsx';
import { DivisionMark } from '../../components/ui/DivisionMark.tsx';
import { SectionHeader } from '../../components/ui/SectionHeader.tsx';
import { groupedCategories } from '../../constants/catalog.ts';
import { DIVISION_TONE } from '../../constants/colors.ts';
import { PlayerBib } from '../../features/groupStage/PlayerBadges.tsx';
import { delegationCodeOf } from '../../features/participants/delegations.ts';
import { groupedCategoryOf } from '../../features/participants/pairs.ts';
import {
  teamCompetitionName,
  teamlessCodes,
  teamsInGroups,
} from '../../features/participants/teams.ts';
import { competitionTitle } from '../../features/print/report.ts';
import type { Tournament } from '../../features/tournament/useTournament.ts';
import { TeamFormModal } from './TeamFormModal.tsx';

// Equipos: the teams of every category, men's and women's apart (never mixed). Formed from the
// TEAM codes of the list or by hand, in the category chosen. Once in its groups a team can only
// replace players; dissolving it needs it out of its group first.

const iconButtonClass =
  'grid size-8 place-items-center rounded-lg text-neutral-400 transition-colors hover:bg-neutral-800 hover:text-white';

type OpenModal =
  | { kind: 'add'; category: string }
  | { kind: 'edit'; team: Team; locked: boolean }
  | { kind: 'remove'; team: Team; locked: boolean }
  | null;

/** Confirms dissolving a team, or explains why it can't be (it is in its groups). */
function RemoveTeamModal({
  team,
  locked,
  onClose,
  onRemove,
}: {
  team: Team;
  locked: boolean;
  onClose: () => void;
  onRemove: (teamId: string) => Promise<void>;
}) {
  const toast = useToast();
  const [removing, setRemoving] = useState(false);

  if (locked) {
    return (
      <Modal
        open
        onClose={onClose}
        title="No se puede disolver todavía"
        description={`${team.name} ya está en los grupos de ${teamCompetitionName(team)}.`}
      >
        <p className="text-sm text-neutral-300">
          Con los grupos sorteados solo se pueden cambiar sus jugadores (con el lápiz). Para
          disolverlo, primero sácalo de su grupo en Grupos (o vuelve a sortear).
        </p>
        <div className="mt-5 flex justify-end">
          <Button variant="outlined" onClick={onClose}>
            Entendido
          </Button>
        </div>
      </Modal>
    );
  }

  const confirm = async () => {
    setRemoving(true);
    try {
      await onRemove(team.id);
      toast.success('Equipo disuelto', `${team.name}: sus jugadores siguen inscritos.`);
      onClose();
    } catch (failure) {
      toast.error(
        'No se pudo disolver el equipo',
        failure instanceof ApiError ? failure.message : 'Ocurrió un error inesperado.',
      );
      setRemoving(false);
    }
  };

  return (
    <Modal
      open
      onClose={() => {
        if (!removing) onClose();
      }}
      title={`¿Disolver ${team.name}?`}
      description={`${teamCompetitionName(team)}. Sus jugadores siguen inscritos y pueden formar otro equipo.`}
    >
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outlined" disabled={removing} onClick={onClose}>
          Cancelar
        </Button>
        <button
          type="button"
          disabled={removing}
          onClick={() => {
            void confirm();
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 font-display text-sm font-medium text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {removing ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Trash2 className="size-4" aria-hidden="true" />
          )}
          Disolver
        </button>
      </div>
    </Modal>
  );
}

/** Division of a team or player by gender (teams are never mixed). */
const divisionOf = (gender: Player['gender']): Division | null => {
  if (gender === 'F') return 'Femenino';
  if (gender === 'M') return 'Masculino';
  return null;
};

/** The divisions teams play: the tournament's men's and/or women's (both when only Mixto). */
function teamDivisions(divisions: Division[]): Division[] {
  const apart = divisions.filter((division) => division !== 'Mixto');
  return apart.length > 0 ? apart : ['Femenino', 'Masculino'];
}

function TeamRow({
  team,
  index,
  ranked,
  locked,
  canEdit,
  onEdit,
  onRemove,
}: {
  team: Team;
  index: number;
  /** Players whose rankings make the team's (3, or 2 in Corbillon). */
  ranked: number;
  locked: boolean;
  canEdit: boolean;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const ranking = participantRanking(team, ranked);
  return (
    <li className="flex items-start gap-3 px-3 py-2.5">
      <span className="w-5 shrink-0 pt-0.5 text-right font-mono text-xs text-neutral-500 tabular-nums">
        {index + 1}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-neutral-100">{team.name}</p>
        <p className="truncate text-xs text-neutral-500">
          {[
            delegationCodeOf(team),
            team.label ? `código ${team.label}` : 'a mano',
            ranking === null ? null : `${String(ranking)} pts`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <ul className="mt-1.5 flex flex-wrap gap-1.5">
          {team.members.map((member) => (
            <li
              key={member.id}
              className="flex items-center gap-1.5 rounded-full bg-neutral-800/80 py-0.5 pr-2 pl-0.5 text-xs text-neutral-300"
            >
              <PlayerBib value={member.bib} />
              {member.name}
            </li>
          ))}
        </ul>
      </div>
      {locked && (
        <Lock className="mt-1 size-3.5 shrink-0 text-neutral-500" aria-label="En sus grupos" />
      )}
      {canEdit && (
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={onEdit}
            className={iconButtonClass}
            aria-label={`Editar ${team.name}`}
          >
            <Pencil className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onRemove}
            className={iconButtonClass}
            aria-label={`Disolver ${team.name}`}
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </li>
  );
}

/**
 * Equipos: every category with its teams (women's and men's apart), the players with a TEAM
 * code still in no team, and the buttons to form teams from the codes or by hand.
 */
export function TeamsPage() {
  const tournament = useOutletContext<Tournament>();
  const { view, data, canEdit, selectCategory, addTeam, updateTeam, removeTeam, formLabelTeams } =
    tournament;
  const toast = useToast();
  const [open, setOpen] = useState<OpenModal>(null);
  const [forming, setForming] = useState(false);
  const [formed, setFormed] = useState<{ formed: number; warnings: string[] } | null>(null);

  // Only for a team competition (another modality chosen in the header goes to its groups).
  if (!isTeamCompetition(view.competition)) {
    return <Navigate to="../grupos" relative="path" replace />;
  }

  const system = view.settings.teamSystem;
  const { min, max, positions } = teamSize(system);
  const inGroups = teamsInGroups(data);
  const known = new Set(data.categories.map((c) => c.name));
  const inTeam = new Set(data.teams.flatMap((team) => team.members.map((m) => m.id)));
  const divisions = teamDivisions(view.settings.divisions);
  const byRanking = (a: Team, b: Team) =>
    (participantRanking(b, positions) ?? -1) - (participantRanking(a, positions) ?? -1) ||
    a.name.localeCompare(b.name, 'es');

  const cards = groupedCategories(view.settings.categories).map((category) => {
    const lists = divisions.map((division) => ({
      division,
      key: `Equipos · ${category} · ${division}`,
      teams: data.teams
        .filter(
          (team) =>
            team.category === category &&
            divisionOf(team.members.at(0)?.gender ?? null) === division,
        )
        .sort(byRanking),
      waiting: data.players.filter(
        (player) =>
          player.modalities.team !== null &&
          !inTeam.has(player.id) &&
          player.category !== null &&
          groupedCategoryOf(player.category) === category &&
          divisionOf(player.gender) === division,
      ),
    }));
    return { category, lists, total: lists.reduce((sum, list) => sum + list.teams.length, 0) };
  });
  const total = data.teams.length;
  const withTeams = cards.filter((card) => card.total > 0).length;
  const waitingCodes = teamlessCodes(data.players, data.teams);

  const formFromCodes = async () => {
    setForming(true);
    try {
      const result = await formLabelTeams();
      setFormed(result);
      if (result.formed === 0 && result.warnings.length === 0) {
        toast.success('Nada que formar', 'Todos los jugadores con código TEAM ya tienen equipo.');
      }
    } catch (failure) {
      toast.error(
        'No se pudieron formar los equipos',
        failure instanceof ApiError ? failure.message : 'Ocurrió un error inesperado.',
      );
    } finally {
      setForming(false);
    }
  };

  const sizeText = min === max ? String(min) : `${String(min)} a ${String(max)}`;
  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title="Equipos"
        text={`${TEAM_SYSTEM_NAME[system]}: ${String(total)} ${total === 1 ? 'equipo' : 'equipos'} en ${String(withTeams)} de ${String(cards.length)} categorías. Cada categoría y rama sortea sus propios grupos.`}
      >
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outlined"
              disabled={forming || waitingCodes === 0}
              title={
                waitingCodes === 0
                  ? 'No hay jugadores con código TEAM sin equipo.'
                  : 'Forma los equipos de los códigos TEAM de la lista.'
              }
              onClick={() => {
                void formFromCodes();
              }}
            >
              {forming ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Tags className="size-4" aria-hidden="true" />
              )}
              Formar desde códigos
            </Button>
            <Button
              onClick={() => {
                setOpen({ kind: 'add', category: view.competition.category });
              }}
            >
              <UsersRound className="size-4" aria-hidden="true" />
              Armar equipo
            </Button>
          </div>
        )}
      </SectionHeader>

      {formed && (formed.formed > 0 || formed.warnings.length > 0) && (
        <div
          role="status"
          className="flex flex-col gap-2 rounded-xl border border-white/10 bg-neutral-900/60 px-4 py-3 text-sm"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-neutral-200">
              {formed.formed === 1
                ? 'Se formó 1 equipo desde los códigos.'
                : `Se formaron ${String(formed.formed)} equipos desde los códigos.`}
            </p>
            <button
              type="button"
              onClick={() => {
                setFormed(null);
              }}
              className={iconButtonClass}
              aria-label="Cerrar aviso"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
          {formed.warnings.length > 0 && (
            <ul className="flex flex-col gap-1 text-amber-200">
              {formed.warnings.map((warning) => (
                <li key={warning} className="flex gap-2">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  {warning}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-2">
        {cards.map(({ category, lists, total: count }) => (
          <section
            key={category}
            aria-label={`Equipos ${category}`}
            className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-neutral-900/40 p-4"
          >
            <header>
              <h3 className="font-display text-lg font-semibold text-white">{category}</h3>
              <p className="text-xs text-neutral-500">
                {count === 0
                  ? 'Sin equipos'
                  : `${String(count)} ${count === 1 ? 'equipo' : 'equipos'}`}
              </p>
            </header>

            {lists.map((list) => {
              const current = list.key === view.category;
              return (
                <div
                  key={list.division}
                  className={`rounded-xl border border-l-2 ${
                    current ? 'border-primary-500/60 bg-primary-500/5' : 'border-white/5'
                  } ${DIVISION_TONE[list.division].edge}`}
                >
                  <div className="flex items-center justify-between gap-2 border-b border-white/5 px-3 py-2">
                    <p className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-neutral-400 uppercase">
                      <DivisionMark division={list.division} />
                      {competitionTitle({ modality: 'Equipos', category, division: list.division })}
                      <span className="ml-2 text-neutral-500 normal-case">{list.teams.length}</span>
                    </p>
                    {current ? (
                      <span className="text-[11px] font-medium text-primary-300">
                        Competencia elegida
                      </span>
                    ) : (
                      known.has(list.key) && (
                        <button
                          type="button"
                          onClick={() => {
                            selectCategory(list.key);
                          }}
                          className="text-[11px] font-medium text-neutral-400 underline-offset-2 hover:text-white hover:underline"
                        >
                          Elegir (grupos y partidos)
                        </button>
                      )
                    )}
                  </div>
                  {list.teams.length === 0 ? (
                    <p className="px-3 py-3 text-sm text-neutral-500">Sin equipos.</p>
                  ) : (
                    <ol className="divide-y divide-white/5">
                      {list.teams.map((team, index) => {
                        const locked = inGroups.has(team.id);
                        return (
                          <TeamRow
                            key={team.id}
                            team={team}
                            index={index}
                            ranked={positions}
                            locked={locked}
                            canEdit={canEdit}
                            onEdit={() => {
                              setOpen({ kind: 'edit', team, locked });
                            }}
                            onRemove={() => {
                              setOpen({ kind: 'remove', team, locked });
                            }}
                          />
                        );
                      })}
                    </ol>
                  )}
                  {list.waiting.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-white/5 px-3 py-2">
                      <span className="text-xs text-neutral-500">Con código y sin equipo:</span>
                      {list.waiting.map((player) => (
                        <span
                          key={player.id}
                          className="rounded-full bg-neutral-800 px-2 py-0.5 text-xs text-neutral-300"
                        >
                          {player.bib} {player.name} · {player.modalities.team}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        ))}
      </div>

      <p className="flex gap-2 text-sm text-neutral-400">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        Cada equipo tiene de {sizeText} jugadores, todos hombres o todas mujeres, y juega la
        categoría que elijas: la de sus jugadores o una mayor (nadie juega en una categoría menor
        que la propia). Se llama como su delegación, numerado si hay más de uno en su competencia.
        Se siembra por la suma de los rankings de sus {positions} mejores jugadores. Con los grupos
        sorteados solo se cambian jugadores; para disolverlo, primero sácalo de su grupo.
      </p>

      {open?.kind === 'add' && (
        <TeamFormModal
          system={system}
          categories={groupedCategories(view.settings.categories)}
          defaultCategory={open.category}
          players={data.players}
          teams={data.teams}
          onClose={() => {
            setOpen(null);
          }}
          onSave={(playerIds, category) => addTeam(playerIds, category)}
        />
      )}
      {open?.kind === 'edit' && (
        <TeamFormModal
          team={open.team}
          system={system}
          categories={groupedCategories(view.settings.categories)}
          defaultCategory={open.team.category}
          locked={open.locked}
          players={data.players}
          teams={data.teams}
          onClose={() => {
            setOpen(null);
          }}
          onSave={(playerIds, category) => updateTeam(open.team.id, playerIds, category)}
        />
      )}
      {open?.kind === 'remove' && (
        <RemoveTeamModal
          team={open.team}
          locked={open.locked}
          onClose={() => {
            setOpen(null);
          }}
          onRemove={removeTeam}
        />
      )}
    </div>
  );
}
