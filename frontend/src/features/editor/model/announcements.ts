import { dropToMove, type DragItem, type Move } from './dropToMove';
import { findConcept } from './operations';
import type { Outline } from './types';

// What screen readers hear while dragging (sketch B25, ADR-0016).

export const DRAG_INSTRUCTIONS =
  'Para mover, pulsa Espacio, usa las flechas y pulsa Espacio para soltar. Esc cancela.';

function titleOf(topics: Outline, item: DragItem): string {
  const title =
    item.type === 'topic'
      ? topics.find((topic) => topic.id === item.id)?.title
      : findConcept(topics, item.id)?.concept.title;
  return title?.trim() || '(sin título)';
}

interface Place {
  readonly position: number;
  readonly of: number;
  /** Title of the topic that would contain the concept; absent for a topic. */
  readonly topicTitle?: string;
}

/** Where the dragged item would end up: the move of the drop, or where it already is. */
function placeOf(topics: Outline, active: DragItem, move: Move | null): Place | null {
  if (active.type === 'topic') {
    const index = move ? move.index : topics.findIndex((topic) => topic.id === active.id);
    return { position: index + 1, of: topics.length };
  }
  const dragged = findConcept(topics, active.id);
  if (!dragged) {
    return null;
  }
  if (move?.type !== 'concept') {
    return {
      position: dragged.conceptIndex + 1,
      of: dragged.topic.concepts.length,
      topicTitle: titleOf(topics, { type: 'topic', id: dragged.topic.id }),
    };
  }
  const target = topics.find((topic) => topic.id === move.topicId);
  const sameTopic = move.topicId === dragged.topic.id;
  return {
    position: move.index + 1,
    of: (target?.concepts.length ?? 0) + (sameTopic ? 0 : 1),
    topicTitle: titleOf(topics, { type: 'topic', id: move.topicId }),
  };
}

export function pickedUp(topics: Outline, active: DragItem): string {
  return `Tomaste «${titleOf(topics, active)}».`;
}

export function movedOver(topics: Outline, active: DragItem, over: DragItem | null): string {
  const title = titleOf(topics, active);
  const place = over ? placeOf(topics, active, dropToMove(topics, active, over)) : null;
  if (!place) {
    return `«${title}» no está sobre ningún lugar.`;
  }
  const where = place.topicTitle ? ` en «${place.topicTitle}»` : '';
  return `«${title}» está en la posición ${place.position} de ${place.of}${where}.`;
}

export function dropped(topics: Outline, active: DragItem, over: DragItem | null): string {
  const title = titleOf(topics, active);
  const place = over ? placeOf(topics, active, dropToMove(topics, active, over)) : null;
  if (!place) {
    return `Soltaste «${title}» fuera de la lista. No se movió.`;
  }
  const where = place.topicTitle ? ` en «${place.topicTitle}»,` : ' en la';
  return `Soltaste «${title}»${where} posición ${place.position}.`;
}

export const CANCELLED = 'Cancelaste el movimiento.';
