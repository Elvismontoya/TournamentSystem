import {
  Info,
  LoaderCircle,
  Lock,
  Pencil,
  Tags,
  Trash2,
  TriangleAlert,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { ApiError } from '../../api/client.ts';
import {
  participantBib,
  participantName,
  participantRanking,
  type Division,
  type Pair,
  type PairModality,
  type Player,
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
import {
  groupedCategoryOf,
  pairCompetitionName,
  pairsInBracket,
  unpairedLabels,
} from '../../features/participants/pairs.ts';
import { competitionTitle } from '../../features/print/report.ts';
import type { Tournament } from '../../features/tournament/useTournament.ts';
import { PairFormModal } from './PairFormModal.tsx';

// Doubles and mixed doubles have no groups: in their place (the "Parejas" section) the pairs
// of the modality shown are formed, every category at once: from the DB/DX labels of the list
// or by hand, in the category chosen. After the draw of their bracket a pair can only change
// a player; separating it needs the draw deleted first.

const iconButtonClass =
  'grid size-8 place-items-center rounded-lg text-neutral-400 transition-colors hover:bg-neutral-800 hover:text-white';

type OpenModal =
  | { kind: 'add'; category: string }
  | { kind: 'edit'; pair: Pair; locked: boolean }
  | { kind: 'remove'; pair: Pair; locked: boolean }
  | null;

/** Confirms separating a pair, or explains why it can't be (it is in a drawn bracket). */
function RemovePairModal({
  pair,
  locked,
  onClose,
  onRemove,
}: {
  pair: Pair;
  locked: boolean;
  onClose: () => void;
  onRemove: (pairId: string) => Promise<void>;
}) {
  const toast = useToast();
  const [removing, setRemoving] = useState(false);

  if (locked) {
    return (
      <Modal
        open
        onClose={onClose}
        title="No se puede separar todavía"
        description={`${participantName(pair)} ya está en la llave de ${pairCompetitionName(pair)}.`}
      >
        <p className="text-sm text-neutral-300">
          Con la llave sorteada solo se puede cambiar a uno de sus jugadores (con el lápiz). Para
          separarla, primero borra el sorteo en Llaves y después vuelve aquí.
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
      await onRemove(pair.id);
      toast.success('Pareja separada', `${participantName(pair)} ya no juegan juntos.`);
      onClose();
    } catch (failure) {
      toast.error(
        'No se pudo separar la pareja',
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
      title="¿Separar pareja?"
      description={`${participantName(pair)} (${pairCompetitionName(pair)}) dejan de jugar juntos. Los dos siguen inscritos.`}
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
          Separar
        </button>
      </div>
    </Modal>
  );
}

/** A player's label in this modality ("DM1", "DX2"), or null. */
const labelOf = (player: Player, modality: PairModality) =>
  modality === 'Dobles mixtos' ? player.modalities.mixed : player.modalities.doubles;

/** Division of a doubles pair or player (by gender); mixed doubles is one list. */
const divisionOf = (modality: PairModality, gender: Player['gender']): Division | null => {
  if (modality === 'Dobles mixtos') return 'Mixto';
  if (gender === 'F') return 'Femenino';
  if (gender === 'M') return 'Masculino';
  return null;
};

/** Key of a pair competition ("Dobles · U15 · Femenino", "Mixtos · U13"). */
const competitionKey = (modality: PairModality, category: string, division: Division) =>
  modality === 'Dobles mixtos' ? `Mixtos · ${category}` : `Dobles · ${category} · ${division}`;

/** Highest ranking (sum of both) first, no ranking last; then by name. */
function byRanking(a: Pair, b: Pair): number {
  const first = participantRanking(a);
  const second = participantRanking(b);
  if (first !== second) return (second ?? -1) - (first ?? -1);
  return participantName(a).localeCompare(participantName(b), 'es');
}

/** One competition's list inside a category card (Femenino, Masculino, or the mixed one). */
interface PairList {
  division: Division;
  /** Competition key, to choose it in the header. */
  key: string;
  pairs: Pair[];
  /** Players with this modality's label and no pair yet. */
  waiting: Player[];
}

function PairRow({
  pair,
  index,
  modality,
  locked,
  outside,
  canEdit,
  onEdit,
  onRemove,
}: {
  pair: Pair;
  index: number;
  modality: PairModality;
  locked: boolean;
  outside: boolean;
  canEdit: boolean;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const ranking = participantRanking(pair);
  const delegation = delegationCodeOf(pair);
  return (
    <li className="flex items-center gap-3 px-3 py-2.5">
      <span className="w-5 shrink-0 text-right font-mono text-xs text-neutral-500 tabular-nums">
        {index + 1}
      </span>
      <PlayerBib value={participantBib(pair)} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-neutral-100">{participantName(pair)}</p>
        <p className="truncate text-xs text-neutral-500">
          {[delegation, pair.label ?? 'a mano', ranking === null ? null : `${String(ranking)} pts`]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      {outside && (
        <span
          title="Se formó después del sorteo: no está en la llave hasta resortearla o ponerla en un bye."
          className="shrink-0 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-300"
        >
          Sin llave
        </span>
      )}
      {locked && (
        <Lock className="size-3.5 shrink-0 text-neutral-500" aria-label="En la llave sorteada" />
      )}
      {canEdit && (
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={onEdit}
            className={iconButtonClass}
            aria-label={`Editar ${participantName(pair)} (${modality})`}
          >
            <Pencil className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onRemove}
            className={iconButtonClass}
            aria-label={`Separar ${participantName(pair)} (${modality})`}
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </li>
  );
}

/**
 * Parejas (doubles and mixed doubles): every category of the modality shown, with its pairs
 * (by division in doubles), the players with a label still waiting for a partner, and the
 * buttons to form pairs from the labels or by hand.
 */
export function PairsPage({ tournament }: { tournament: Tournament }) {
  const { view, data, canEdit, selectCategory, addPair, updatePair, removePair, formLabelPairs } =
    tournament;
  const toast = useToast();
  const [open, setOpen] = useState<OpenModal>(null);
  const [forming, setForming] = useState(false);
  const [formed, setFormed] = useState<{ formed: number; warnings: string[] } | null>(null);

  const modality: PairModality =
    view.competition.modality === 'Dobles mixtos' ? 'Dobles mixtos' : 'Dobles';
  const inBracket = pairsInBracket(data);
  const outside = new Set(data.categories.flatMap((c) => c.withoutBracket.map((p) => p.id)));
  const known = new Set(data.categories.map((c) => c.name));
  const pairsOfModality = data.pairs.filter((pair) => pair.modality === modality);
  const paired = new Set(pairsOfModality.flatMap((pair) => pair.members.map((m) => m.id)));
  const divisions: Division[] =
    modality === 'Dobles mixtos' ? ['Mixto'] : ['Femenino', 'Masculino'];

  const cards = groupedCategories(view.settings.categories).map((category) => {
    const lists: PairList[] = divisions.map((division) => ({
      division,
      key: competitionKey(modality, category, division),
      pairs: pairsOfModality
        .filter(
          (pair) =>
            pair.category === category && divisionOf(modality, pair.members[0].gender) === division,
        )
        .sort(byRanking),
      waiting: data.players.filter(
        (player) =>
          labelOf(player, modality) !== null &&
          !paired.has(player.id) &&
          player.category !== null &&
          groupedCategoryOf(player.category) === category &&
          divisionOf(modality, player.gender) === division,
      ),
    }));
    return { category, lists, total: lists.reduce((sum, list) => sum + list.pairs.length, 0) };
  });
  const total = pairsOfModality.length;
  const withPairs = cards.filter((card) => card.total > 0).length;
  const waitingLabels = unpairedLabels(data.players, data.pairs);

  const formFromLabels = async () => {
    setForming(true);
    try {
      const result = await formLabelPairs();
      setFormed(result);
      if (result.formed === 0 && result.warnings.length === 0) {
        toast.success('Nada que formar', 'Todos los jugadores con etiqueta ya tienen pareja.');
      }
    } catch (failure) {
      toast.error(
        'No se pudieron formar las parejas',
        failure instanceof ApiError ? failure.message : 'Ocurrió un error inesperado.',
      );
    } finally {
      setForming(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title="Parejas"
        text={`${modality}: ${String(total)} ${total === 1 ? 'pareja' : 'parejas'} en ${String(withPairs)} de ${String(cards.length)} categorías. Cada categoría${modality === 'Dobles' ? ' y rama' : ''} sortea su propia llave.`}
      >
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outlined"
              disabled={forming || waitingLabels === 0}
              title={
                waitingLabels === 0
                  ? 'No hay jugadores con etiqueta DB/DX sin pareja.'
                  : 'Forma las parejas de las etiquetas DB/DX de la lista (dobles y mixtos).'
              }
              onClick={() => {
                void formFromLabels();
              }}
            >
              {forming ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Tags className="size-4" aria-hidden="true" />
              )}
              Formar desde etiquetas
            </Button>
            <Button
              onClick={() => {
                setOpen({ kind: 'add', category: view.competition.category });
              }}
            >
              <Users className="size-4" aria-hidden="true" />
              Armar pareja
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
                ? 'Se formó 1 pareja desde las etiquetas.'
                : `Se formaron ${String(formed.formed)} parejas desde las etiquetas.`}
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
            aria-label={`${modality} ${category}`}
            className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-neutral-900/40 p-4"
          >
            <header>
              <h3 className="font-display text-lg font-semibold text-white">{category}</h3>
              <p className="text-xs text-neutral-500">
                {count === 0
                  ? 'Sin parejas'
                  : `${String(count)} ${count === 1 ? 'pareja' : 'parejas'}`}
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
                      {competitionTitle({ modality, category, division: list.division })}
                      <span className="ml-2 text-neutral-500 normal-case">{list.pairs.length}</span>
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
                          Elegir (llave y partidos)
                        </button>
                      )
                    )}
                  </div>
                  {list.pairs.length === 0 ? (
                    <p className="px-3 py-3 text-sm text-neutral-500">Sin parejas.</p>
                  ) : (
                    <ol className="divide-y divide-white/5">
                      {list.pairs.map((pair, index) => {
                        const locked = inBracket.has(pair.id);
                        return (
                          <PairRow
                            key={pair.id}
                            pair={pair}
                            index={index}
                            modality={modality}
                            locked={locked}
                            outside={outside.has(pair.id)}
                            canEdit={canEdit}
                            onEdit={() => {
                              setOpen({ kind: 'edit', pair, locked });
                            }}
                            onRemove={() => {
                              setOpen({ kind: 'remove', pair, locked });
                            }}
                          />
                        );
                      })}
                    </ol>
                  )}
                  {list.waiting.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-white/5 px-3 py-2">
                      <span className="text-xs text-neutral-500">Con etiqueta y sin pareja:</span>
                      {list.waiting.map((player) => (
                        <span
                          key={player.id}
                          className="rounded-full bg-neutral-800 px-2 py-0.5 text-xs text-neutral-300"
                        >
                          {player.bib} {player.name} · {labelOf(player, modality)}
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
        La pareja juega la categoría que elijas: la suya o una mayor (nadie juega en una categoría
        menor que la propia). Las formadas desde las etiquetas juegan la de sus jugadores. Con la
        llave sorteada solo se cambia a un jugador; para separarla, primero borra el sorteo.
      </p>

      {open?.kind === 'add' && (
        <PairFormModal
          modality={modality}
          categories={groupedCategories(view.settings.categories)}
          defaultCategory={open.category}
          players={data.players}
          pairs={data.pairs}
          onClose={() => {
            setOpen(null);
          }}
          onSave={(playerIds, category) => addPair(modality, playerIds, category)}
        />
      )}
      {open?.kind === 'edit' && (
        <PairFormModal
          pair={open.pair}
          modality={modality}
          categories={groupedCategories(view.settings.categories)}
          defaultCategory={open.pair.category}
          locked={open.locked}
          players={data.players}
          pairs={data.pairs}
          onClose={() => {
            setOpen(null);
          }}
          onSave={(playerIds, category) => updatePair(open.pair.id, playerIds, category)}
        />
      )}
      {open?.kind === 'remove' && (
        <RemovePairModal
          pair={open.pair}
          locked={open.locked}
          onClose={() => {
            setOpen(null);
          }}
          onRemove={removePair}
        />
      )}
    </div>
  );
}
