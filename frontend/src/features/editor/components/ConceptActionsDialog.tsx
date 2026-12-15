import { Button } from '@/shared/components/Button';
import { Dialog } from '@/shared/components/Dialog';
import type { EditableConcept } from '../model/types';

interface ConceptActionsDialogProps {
  readonly concept: EditableConcept | null;
  readonly onDelete: (concept: EditableConcept) => void;
  readonly onClose: () => void;
}

/** Actions of a concept (sketch B24). */
export function ConceptActionsDialog({ concept, onDelete, onClose }: ConceptActionsDialogProps) {
  return (
    <Dialog
      open={concept !== null}
      title={concept ? `Acciones de «${concept.title.trim() || '(sin título)'}»` : ''}
      onClose={onClose}
    >
      {concept ? (
        <div className="stack">
          <Button variant="danger" block onClick={() => onDelete(concept)}>
            Eliminar concepto
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Cerrar
          </Button>
        </div>
      ) : null}
    </Dialog>
  );
}
