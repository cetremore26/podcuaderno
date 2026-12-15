import { conceptActionsId, conceptPanelId, conceptToggleId } from '../model/domIds';
import type { ConceptChanges } from '../model/operations';
import type { EditableConcept } from '../model/types';
import { ConceptPanel } from './ConceptPanel';

interface EditorConceptProps {
  readonly concept: EditableConcept;
  readonly open: boolean;
  readonly onToggle: () => void;
  readonly onActions: () => void;
  readonly onEdit: (changes: ConceptChanges) => void;
}

/** A concept of the outline (sketch B22): a button opens it to edit (B23) and "⋯" shows its actions (B24). */
export function EditorConcept({ concept, open, onToggle, onActions, onEdit }: EditorConceptProps) {
  const title = concept.title.trim() || '(sin título)';

  return (
    <li className="editor-concept">
      <div className="editor-concept__header">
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
      {open ? <ConceptPanel concept={concept} onEdit={onEdit} /> : null}
    </li>
  );
}
