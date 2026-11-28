import { LoaderCircle, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ApiError } from '../../api/client.ts';
import { tournamentsApi } from '../../api/tournaments.ts';
import type { TournamentSummary } from '../../api/types.ts';
import { Modal } from '../../components/Modal.tsx';
import { useToast } from '../../components/toast/toastContext.ts';
import { Button } from '../../components/ui/Button.tsx';
import { Field, Input } from '../../components/ui/form.tsx';

/**
 * Confirms deleting a tournament for good (players, draws, results and brackets): the name
 * has to be typed, so it can't happen by a stray click.
 */
export function DeleteTournamentModal({
  tournament,
  onClose,
  onDeleted,
}: {
  tournament: TournamentSummary;
  onClose: () => void;
  /** Called once the server deleted it. */
  onDeleted: (id: string) => void;
}) {
  const toast = useToast();
  const [typed, setTyped] = useState('');
  const [deleting, setDeleting] = useState(false);
  const matches = typed.trim() === tournament.name.trim();

  const confirm = async () => {
    setDeleting(true);
    try {
      await tournamentsApi.remove(tournament.id);
      toast.success('Torneo eliminado', `«${tournament.name}» se eliminó con todos sus datos.`);
      onDeleted(tournament.id);
      onClose();
    } catch (failure) {
      toast.error(
        'No se pudo eliminar el torneo',
        failure instanceof ApiError ? failure.message : 'Ocurrió un error inesperado.',
      );
      setDeleting(false);
    }
  };

  return (
    <Modal
      open
      onClose={() => {
        if (!deleting) onClose();
      }}
      title="¿Eliminar este torneo?"
      description={`Se borran «${tournament.name}», sus ${String(tournament.registered)} inscritos, los grupos, los resultados y las llaves. No se puede deshacer.`}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (matches && !deleting) void confirm();
        }}
        className="space-y-5"
      >
        <Field
          id="delete-tournament-name"
          label={`Escribe «${tournament.name}» para confirmar`}
          required
        >
          <Input
            id="delete-tournament-name"
            type="text"
            autoComplete="off"
            value={typed}
            onChange={(event) => {
              setTyped(event.target.value);
            }}
          />
        </Field>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outlined" disabled={deleting} onClick={onClose}>
            Cancelar
          </Button>
          <button
            type="submit"
            disabled={!matches || deleting}
            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 font-display text-sm font-medium text-white transition-colors hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {deleting ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Trash2 className="size-4" aria-hidden="true" />
            )}
            Eliminar torneo
          </button>
        </div>
      </form>
    </Modal>
  );
}
