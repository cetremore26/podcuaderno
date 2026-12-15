import { ADD_TOPIC_ID, addConceptId, conceptHandleId, topicHeadingId } from './domIds';
import { findConcept } from './operations';
import type { Outline } from './types';

/** Where the focus goes when a concept is deleted (B24): the handle of the next concept, else of the previous one, else "Agregar". */
export function focusAfterDeletingConcept(topics: Outline, conceptId: string): string {
  const found = findConcept(topics, conceptId);
  if (!found) {
    return ADD_TOPIC_ID;
  }
  const { concepts } = found.topic;
  const neighbour = concepts[found.conceptIndex + 1] ?? concepts[found.conceptIndex - 1];
  return neighbour ? conceptHandleId(neighbour.id) : addConceptId(found.topic.id);
}

/** Where the focus goes when a topic is deleted: the next topic, else the previous one, else "Agregar tema". */
export function focusAfterDeletingTopic(topics: Outline, topicId: string): string {
  const index = topics.findIndex((topic) => topic.id === topicId);
  const neighbour = index < 0 ? undefined : (topics[index + 1] ?? topics[index - 1]);
  return neighbour ? topicHeadingId(neighbour.id) : ADD_TOPIC_ID;
}
