import { useState } from 'react';
import { Button } from '@/shared/components/Button';
import { Dialog } from '@/shared/components/Dialog';
import type { ConceptPlace } from '../model/places';
import type { EditableConcept } from '../model/types';

interface ConceptActionsDialogProps {
  readonly place: ConceptPlace | null;
  readonly onMoveUp: () => void;
  readonly onMoveDown: () => void;
  readonly onMoveToTopic: (topicId: string) => void;
  readonly onMerge: () => void;
  readonly onDelete: (concept: EditableConcept) => void;
  readonly onClose: () => void;
}

/** Actions of a concept (sketch B24); moving with buttons is the alternative to dragging (ADR-0016). */
export function ConceptActionsDialog({ place, onClose, ...actions }: ConceptActionsDialogProps) {
  return (
    <Dialog
      open={place !== null}
      title={place ? `Acciones de «${place.concept.title.trim() || '(sin título)'}»` : ''}
      onClose={onClose}
    >
      {place ? <ConceptActions place={place} onClose={onClose} {...actions} /> : null}
    </Dialog>
  );
}

function ConceptActions({
  place,
  onMoveUp,
  onMoveDown,
  onMoveToTopic,
  onMerge,
  onDelete,
  onClose,
}: ConceptActionsDialogProps & { readonly place: ConceptPlace }) {
  const [targetTopic, setTargetTopic] = useState(place.otherTopics[0]?.id ?? '');

  return (
    <div className="stack">
      <Button variant="secondary" block disabled={place.isFirst} onClick={onMoveUp}>
        Subir
      </Button>
      <Button variant="secondary" block disabled={place.isLast} onClick={onMoveDown}>
        Bajar
      </Button>
      {place.otherTopics.length > 0 ? (
        <div className="field">
          <label className="field__label" htmlFor="concept-target-topic">
            Mover a otro tema
          </label>
          <select
            id="concept-target-topic"
            className="field__input"
            value={targetTopic}
            onChange={(event) => setTargetTopic(event.target.value)}
          >
            {place.otherTopics.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {topic.title.trim() || '(sin título)'}
              </option>
            ))}
          </select>
          <Button variant="secondary" onClick={() => onMoveToTopic(targetTopic)}>
            Mover
          </Button>
        </div>
      ) : null}
      {place.next ? (
        <Button variant="secondary" block onClick={onMerge}>
          Unir con el siguiente ({place.next.title.trim() || '(sin título)'})
        </Button>
      ) : null}
      <Button variant="danger" block onClick={() => onDelete(place.concept)}>
        Eliminar concepto
      </Button>
      <Button variant="secondary" onClick={onClose}>
        Cerrar
      </Button>
    </div>
  );
}
