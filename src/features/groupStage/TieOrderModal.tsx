import { ArrowDown, ArrowUp, LoaderCircle } from 'lucide-react';
import { useState } from 'react';
import { ApiError } from '../../api/client.ts';
import { isTeam, participantBib, participantName, type TieDetail } from '../../api/types.ts';
import { Modal } from '../../components/Modal.tsx';
import { useToast } from '../../components/toast/toastContext.ts';
import { Button } from '../../components/ui/Button.tsx';
import { delegationCodeOf } from '../participants/delegations.ts';

/**
 * Sets the order of a tie no criterion breaks (the result of the draw): the organizer puts
 * the tied players in order, and that decides their places and who qualifies.
 */
export function TieOrderModal({
  groupName,
  tie,
  qualifiersPerGroup,
  onSave,
  onClose,
}: {
  groupName: string;
  tie: TieDetail;
  qualifiersPerGroup: number;
  /** Saves the order (player ids, best first); an empty list removes it. Rejects with ApiError. */
  onSave: (playerIds: string[]) => Promise<void>;
  onClose: () => void;
}) {
  const toast = useToast();
  const [order, setOrder] = useState(tie.players.map((entry) => entry.row.player));
  const [saving, setSaving] = useState(false);
  // Places the tie covers: from the best of them on (e.g. 1.º to 3.º).
  const firstPlace = Math.min(...tie.players.map((entry) => entry.row.position));
  const drawn = tie.decidedBy === 'draw';

  const move = (from: number, to: number) => {
    setOrder((current) => {
      const next = [...current];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });
  };

  const save = async (playerIds: string[]) => {
    setSaving(true);
    try {
      await onSave(playerIds);
      toast.success(
        playerIds.length > 0 ? 'Desempate definido' : 'Orden del sorteo quitado',
        playerIds.length > 0
          ? `Grupo ${groupName}: los puestos y los clasificados ya siguen el orden del sorteo.`
          : `Grupo ${groupName}: el empate vuelve a quedar sin resolver.`,
      );
      onClose();
    } catch (failure) {
      toast.error(
        'No se pudo guardar el desempate',
        failure instanceof ApiError ? failure.message : 'Ocurrió un error inesperado.',
      );
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={() => {
        if (!saving) onClose();
      }}
      title={`Desempate por sorteo · Grupo ${groupName}`}
      description="Ningún criterio separa a estos participantes. Ordénalos según el sorteo: el primero queda arriba. Así se definen sus puestos y quién clasifica."
    >
      <ol className="flex flex-col gap-2">
        {order.map((player, index) => {
          const place = firstPlace + index;
          const qualifies = place <= qualifiersPerGroup;
          return (
            <li
              key={player.id}
              className="flex items-center gap-3 rounded-xl border border-neutral-700 px-3 py-2.5"
            >
              <span className="w-8 font-display text-sm font-bold text-tertiary-300">
                {place}.º
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-white">
                  {participantName(player)}
                </span>
                <span className="text-xs text-neutral-400">
                  {isTeam(player) ? '' : `Nr. ${participantBib(player)} · `}
                  {delegationCodeOf(player) ?? ''}
                </span>
              </span>
              {qualifies && (
                <span className="rounded-md bg-secondary-500/15 px-2 py-0.5 text-xs font-medium text-secondary-300">
                  Clasifica
                </span>
              )}
              <div className="flex gap-1">
                <button
                  type="button"
                  disabled={index === 0 || saving}
                  onClick={() => {
                    move(index, index - 1);
                  }}
                  aria-label={`Subir a ${participantName(player)}`}
                  className="grid size-8 place-items-center rounded-lg text-neutral-400 hover:bg-neutral-800 hover:text-white disabled:opacity-30 disabled:hover:bg-transparent"
                >
                  <ArrowUp className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={index === order.length - 1 || saving}
                  onClick={() => {
                    move(index, index + 1);
                  }}
                  aria-label={`Bajar a ${participantName(player)}`}
                  className="grid size-8 place-items-center rounded-lg text-neutral-400 hover:bg-neutral-800 hover:text-white disabled:opacity-30 disabled:hover:bg-transparent"
                >
                  <ArrowDown className="size-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-6 flex flex-wrap justify-between gap-3">
        {drawn ? (
          <Button
            variant="ghost"
            disabled={saving}
            onClick={() => {
              void save([]);
            }}
          >
            Quitar el orden del sorteo
          </Button>
        ) : (
          <span />
        )}
        <div className="flex gap-3">
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button
            disabled={saving}
            onClick={() => {
              void save(order.map((player) => player.id));
            }}
          >
            {saving && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
            Guardar orden
          </Button>
        </div>
      </div>
    </Modal>
  );
}
