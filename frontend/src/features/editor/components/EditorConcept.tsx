import { useSortableItem } from '../hooks/useSortableItem';
import {
  conceptActionsId,
  conceptHandleId,
  conceptPanelId,
  conceptToggleId,
} from '../model/domIds';
import type { ConceptChanges } from '../model/operations';
import { normalizeSpokenText } from '@/core/audio/script/textToListen';
import type { EditableConcept } from '../model/types';
import { ConceptPanel } from './ConceptPanel';
import { DragHandle } from './DragHandle';

interface EditorConceptProps {
  readonly concept: EditableConcept;
  readonly open: boolean;
  readonly onToggle: () => void;
  readonly onActions: () => void;
  readonly onEdit: (changes: ConceptChanges) => void;
  readonly onSplit: (offset: number) => void;
}

/** A concept of the outline (sketch B22): a button opens it to edit (B23) and "⋯" shows its actions (B24). */
export function EditorConcept({
  concept,
  open,
  onToggle,
  onActions,
  onEdit,
  onSplit,
}: EditorConceptProps) {
  const title = concept.title.trim() || '(sin título)';
  const { nodeRef, activatorRef, attributes, listeners, style, isDragging } = useSortableItem({
    type: 'concept',
    id: concept.id,
  });

  return (
    <li
      ref={nodeRef}
      style={style}
      className={isDragging ? 'editor-concept editor-concept--dragging' : 'editor-concept'}
    >
      <div className="editor-concept__header">
        <DragHandle
          id={conceptHandleId(concept.id)}
          title={title}
          activatorRef={activatorRef}
          attributes={attributes}
          listeners={listeners}
        />
        <button
          type="button"
          id={conceptToggleId(concept.id)}
          className="editor-concept__toggle"
          aria-expanded={open}
          aria-controls={open ? conceptPanelId(concept.id) : undefined}
          onClick={onToggle}
        >
          <span aria-hidden="true" className="editor-concept__arrow">
            {open ? '▾' : '▸'}
          </span>
          {title}
        </button>
        <button
          type="button"
          id={conceptActionsId(concept.id)}
          className="editor-actions"
          aria-label={`Acciones de «${title}»`}
          onClick={onActions}
        >
          ⋯
        </button>
      </div>
      {!open && normalizeSpokenText(concept.spokenText) !== null ? (
        <p className="editor-concept__tag">con texto para audio</p>
      ) : null}
      {open ? <ConceptPanel concept={concept} onEdit={onEdit} onSplit={onSplit} /> : null}
    </li>
  );
}
