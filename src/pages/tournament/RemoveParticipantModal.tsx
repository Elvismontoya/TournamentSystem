import { LoaderCircle, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../../api/client.ts';
import type { Pair, Player } from '../../api/types.ts';
import { Modal } from '../../components/Modal.tsx';
import { useToast } from '../../components/toast/toastContext.ts';
import { Button } from '../../components/ui/Button.tsx';

interface RemoveParticipantModalProps {
  player: Player;
  /** Name of the group the player is in ("3"), or null if in none. */
  groupName: string | null;
  /** The player's pairs (doubles, mixed): they separate with the removal. */
  pairs?: Pair[];
  /** One of those pairs is in a drawn bracket: the player can't be removed. */
  pairInBracket?: boolean;
  onClose: () => void;
  /** Removes on the server; rejects with ApiError. */
  onRemove: (playerId: string) => Promise<void>;
}

/**
 * Confirms removing a player. Someone in a group can't be removed (their group's matches
 * would change): the modal explains how to take them out first.
 */
export function RemoveParticipantModal({
  player,
  groupName,
  pairs = [],
  pairInBracket = false,
  onClose,
  onRemove,
}: RemoveParticipantModalProps) {
  // "con Eva Gil (Dobles)", the partners that stay without a pair.
  const partners = pairs
    .map((pair) => {
      const partner = pair.members.find((member) => member.id !== player.id);
      return `${partner?.name ?? '—'} (${pair.modality.toLowerCase()})`;
    })
    .join(' y ');
  const toast = useToast();
  const [removing, setRemoving] = useState(false);

  const confirm = async () => {
    setRemoving(true);
    try {
      await onRemove(player.id);
      toast.success(
        'Jugador eliminado',
        `${player.name} (Nr. ${String(player.bib)}) ya no está inscrito.`,
      );
      onClose();
    } catch (failure) {
      toast.error(
        'No se pudo eliminar al jugador',
        failure instanceof ApiError ? failure.message : 'Ocurrió un error inesperado.',
      );
      setRemoving(false);
    }
  };

  if (groupName !== null) {
    return (
      <Modal
        open
        onClose={onClose}
        title="No se puede eliminar todavía"
        description={`${player.name} está en el Grupo ${groupName}.`}
      >
        <p className="text-sm text-neutral-300">
          Eliminarlo cambiaría los partidos de su grupo. Primero sácalo del grupo en{' '}
          <Link to="../grupos" relative="path" className="font-medium text-primary-300 underline">
            Grupos
          </Link>{' '}
          (con «Editar», poniendo a otro jugador en su lugar) o vuelve a sortear los grupos. Después
          podrás eliminarlo desde aquí.
        </p>
        <div className="mt-5 flex justify-end">
          <Button variant="outlined" onClick={onClose}>
            Entendido
          </Button>
        </div>
      </Modal>
    );
  }

  if (pairInBracket) {
    return (
      <Modal
        open
        onClose={onClose}
        title="No se puede eliminar todavía"
        description={`${player.name} juega en pareja con ${partners}, y esa pareja ya está en una llave sorteada.`}
      >
        <p className="text-sm text-neutral-300">
          Primero cambia a {player.name} por otro jugador en su pareja (sección Parejas de esa
          competencia de dobles), o borra el sorteo de esa llave en{' '}
          <Link to="../llaves" relative="path" className="font-medium text-primary-300 underline">
            Llaves
          </Link>
          . Después podrás eliminarlo desde aquí.
        </p>
        <div className="mt-5 flex justify-end">
          <Button variant="outlined" onClick={onClose}>
            Entendido
          </Button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={() => {
        if (!removing) onClose();
      }}
      title="¿Eliminar jugador?"
      description={`${player.name} (Nr. ${String(player.bib)}) dejará de estar inscrito y se libera su cupo.${
        pairs.length > 0 ? ` También se separa su pareja con ${partners}.` : ''
      }`}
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
          Eliminar
        </button>
      </div>
    </Modal>
  );
}
