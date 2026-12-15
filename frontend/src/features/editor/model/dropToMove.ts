import { findConcept, moveConcept, moveTopic } from './operations';
import type { Outline } from './types';

/** What is being dragged or what it is over: a topic or a concept, by id. */
export interface DragItem {
  readonly type: 'topic' | 'concept';
  readonly id: string;
}

export type Move =
  | { readonly type: 'topic'; readonly topicId: string; readonly index: number }
  | {
      readonly type: 'concept';
      readonly conceptId: string;
      readonly topicId: string;
      readonly index: number;
    };

/** The topic an item belongs to: itself for a topic, its topic for a concept. */
function topicIndexOf(topics: Outline, item: DragItem): number {
  if (item.type === 'topic') {
    return topics.findIndex((topic) => topic.id === item.id);
  }
  return findConcept(topics, item.id)?.topicIndex ?? -1;
}

function topicMove(topics: Outline, topicId: string, over: DragItem): Move | null {
  const from = topics.findIndex((topic) => topic.id === topicId);
  const to = topicIndexOf(topics, over);
  return from < 0 || to < 0 || from === to ? null : { type: 'topic', topicId, index: to };
}

function conceptMove(topics: Outline, conceptId: string, over: DragItem): Move | null {
  const dragged = findConcept(topics, conceptId);
  const targetIndex = topicIndexOf(topics, over);
  if (!dragged || targetIndex < 0) {
    return null;
  }
  const target = topics[targetIndex];
  const sameTopic = targetIndex === dragged.topicIndex;
  const overConcept = over.type === 'concept' ? findConcept(topics, over.id) : null;
  // Over a concept: its place. Over a topic (for example an empty one): the end of that topic.
  const endOfTopic = sameTopic ? target.concepts.length - 1 : target.concepts.length;
  const index = overConcept ? overConcept.conceptIndex : endOfTopic;
  if (sameTopic && index === dragged.conceptIndex) {
    return null;
  }
  return { type: 'concept', conceptId, topicId: target.id, index };
}

/**
 * The move a drop means (ADR-0016): a topic takes the place of the topic it is over; a concept takes the place of
 * the concept it is over, also in another topic, or goes to the end of the topic it is over. Null when nothing
 * changes or it was dropped outside the outline.
 */
export function dropToMove(topics: Outline, active: DragItem, over: DragItem | null): Move | null {
  if (!over || (over.type === active.type && over.id === active.id)) {
    return null;
  }
  return active.type === 'topic'
    ? topicMove(topics, active.id, over)
    : conceptMove(topics, active.id, over);
}

/** The outline after the move. */
export function applyMove(topics: Outline, move: Move): Outline {
  return move.type === 'topic'
    ? moveTopic(topics, move.topicId, move.index)
    : moveConcept(topics, move.conceptId, move.topicId, move.index);
}
