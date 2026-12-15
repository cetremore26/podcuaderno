import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { DragItem } from '../model/dropToMove';

/** Screen readers call the handles this instead of the English "sortable". */
const ROLE_DESCRIPTION = 'elemento que se puede mover';

/** A topic or concept that can be dragged by its handle (ADR-0016). */
export function useSortableItem(item: DragItem) {
  const {
    setNodeRef,
    setActivatorNodeRef,
    attributes,
    listeners,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id, data: item, attributes: { roleDescription: ROLE_DESCRIPTION } });
  return {
    nodeRef: setNodeRef,
    activatorRef: setActivatorNodeRef,
    attributes,
    listeners,
    style: { transform: CSS.Translate.toString(transform), transition },
    isDragging,
  };
}
