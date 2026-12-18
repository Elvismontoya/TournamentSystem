import { Info, LoaderCircle, Lock, Pencil, Trash2, Users, X } from 'lucide-react';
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
import { pairCompetitionName, pairsInBracket } from '../../features/participants/pairs.ts';
import { competitionTitle } from '../../features/print/report.ts';
import type { Tournament } from '../../features/tournament/useTournament.ts';
import { PairFormModal } from './PairFormModal.tsx';

// Doubles and mixed doubles have no groups: in their place (the "Parejas" section) the pairs
// of the modality shown are listed, every category at once: from the leagues' registration
// files, or formed here by hand in the category chosen. After the draw of their bracket a pair can only change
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
        <Button
          variant="danger"
          disabled={removing}
          onClick={() => {
            void confirm();
          }}
        >
          {removing ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Trash2 className="size-4" aria-hidden="true" />
          )}
          Separar
        </Button>
      </div>
    </Modal>
  );
}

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
          {[delegation, ranking === null ? null : `${String(ranking)} pts`]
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
 * (by division in doubles), and the button to form one by hand.
 */
export function PairsPage({ tournament }: { tournament: Tournament }) {
  const { view, data, canEdit, selectCategory, addPair, updatePair, removePair } = tournament;
  const [open, setOpen] = useState<OpenModal>(null);

  const modality: PairModality =
    view.competition.modality === 'Dobles mixtos' ? 'Dobles mixtos' : 'Dobles';
  const inBracket = pairsInBracket(data);
  const outside = new Set(data.categories.flatMap((c) => c.withoutBracket.map((p) => p.id)));
  const known = new Set(data.categories.map((c) => c.name));
  const pairsOfModality = data.pairs.filter((pair) => pair.modality === modality);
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
    }));
    return { category, lists, total: lists.reduce((sum, list) => sum + list.pairs.length, 0) };
  });
  const total = pairsOfModality.length;
  const withPairs = cards.filter((card) => card.total > 0).length;
  return (
    <div className="page-stack">
      <SectionHeader
        dock
        title="Parejas"
        text={`${modality}: ${String(total)} ${total === 1 ? 'pareja' : 'parejas'} en ${String(withPairs)} de ${String(cards.length)} categorías. Cada categoría${modality === 'Dobles' ? ' y rama' : ''} sortea su propia llave.`}
      >
        {canEdit && (
          <div className="flex flex-wrap gap-2">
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

      <div className="grid gap-4 xl:grid-cols-2">
        {cards.map(({ category, lists, total: count }) => (
          <section
            key={category}
            aria-label={`${modality} ${category}`}
            className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-neutral-900/45 p-5 backdrop-blur-sm sm:p-6"
          >
            <header>
              <h3 className="title-card">{category}</h3>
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
                </div>
              );
            })}
          </section>
        ))}
      </div>

      <p className="flex gap-2 text-sm text-neutral-400">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        La pareja juega la categoría que elijas: la suya o una mayor (nadie juega en una categoría
        menor que la propia). Con la llave sorteada solo se cambia a un jugador; para separarla,
        primero borra el sorteo.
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
