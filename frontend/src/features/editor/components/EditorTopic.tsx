import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Button } from '@/shared/components/Button';
import { useSortableItem } from '../hooks/useSortableItem';
import { addConceptId, topicActionsId, topicHandleId, topicHeadingId } from '../model/domIds';
import type { ConceptChanges } from '../model/operations';
import type { EditableTopic } from '../model/types';
import { DragHandle } from './DragHandle';
import { EditorConcept } from './EditorConcept';

export interface ConceptHandlers {
  readonly isOpen: (conceptId: string) => boolean;
  readonly onToggle: (conceptId: string) => void;
  readonly onActions: (conceptId: string) => void;
  readonly onEdit: (conceptId: string, changes: ConceptChanges) => void;
  readonly onSplit: (conceptId: string, offset: number) => void;
}

interface EditorTopicProps {
  readonly topic: EditableTopic;
  readonly canAddConcept: boolean;
  readonly concepts: ConceptHandlers;
  readonly onActions: () => void;
  readonly onAddConcept: () => void;
}

/** A topic with its concepts (sketch B22); "⋯" shows its actions (B28). */
export function EditorTopic({
  topic,
  canAddConcept,
  concepts,
  onActions,
  onAddConcept,
}: EditorTopicProps) {
  const headingId = topicHeadingId(topic.id);
  const title = topic.title.trim() || '(sin título)';
  const { nodeRef, activatorRef, attributes, listeners, style, isDragging } = useSortableItem({
    type: 'topic',
    id: topic.id,
  });

  return (
    <section
      ref={nodeRef}
      style={style}
      className={isDragging ? 'editor-topic editor-topic--dragging' : 'editor-topic'}
      aria-labelledby={headingId}
    >
      <div className="editor-topic__header">
        <DragHandle
          id={topicHandleId(topic.id)}
          title={title}
          activatorRef={activatorRef}
          attributes={attributes}
          listeners={listeners}
        />
        <h2 id={headingId} tabIndex={-1}>
          {title}
        </h2>
        <button
          type="button"
          id={topicActionsId(topic.id)}
          className="editor-actions"
          aria-label={`Acciones de «${title}»`}
          onClick={onActions}
        >
          ⋯
        </button>
      </div>
      {topic.concepts.length === 0 ? (
        <p className="muted">(sin conceptos)</p>
      ) : (
        <SortableContext
          items={topic.concepts.map((concept) => concept.id)}
          strategy={verticalListSortingStrategy}
        >
          <ul className="editor-concepts">
            {topic.concepts.map((concept) => (
              <EditorConcept
                key={concept.id}
                concept={concept}
                open={concepts.isOpen(concept.id)}
                onToggle={() => concepts.onToggle(concept.id)}
                onActions={() => concepts.onActions(concept.id)}
                onEdit={(changes) => concepts.onEdit(concept.id, changes)}
                onSplit={(offset) => concepts.onSplit(concept.id, offset)}
              />
            ))}
          </ul>
        </SortableContext>
      )}
      <Button
        variant="secondary"
        id={addConceptId(topic.id)}
        aria-label={`Agregar concepto en «${title}»`}
        disabled={!canAddConcept}
        onClick={onAddConcept}
      >
        <span aria-hidden="true">+&nbsp;</span>Agregar concepto
      </Button>
    </section>
  );
}
