import { findConcept } from './operations';
import type { EditableConcept, EditableTopic, Outline } from './types';

/** A concept and where it is: what the actions dialog needs to offer only the moves that make sense (B24). */
export interface ConceptPlace {
  readonly concept: EditableConcept;
  readonly topicId: string;
  readonly index: number;
  readonly isFirst: boolean;
  readonly isLast: boolean;
  /** The other topics it can move to. */
  readonly otherTopics: readonly Pick<EditableTopic, 'id' | 'title'>[];
}

export function conceptPlace(topics: Outline, conceptId: string): ConceptPlace | null {
  const found = findConcept(topics, conceptId);
  if (!found) {
    return null;
  }
  return {
    concept: found.concept,
    topicId: found.topic.id,
    index: found.conceptIndex,
    isFirst: found.conceptIndex === 0,
    isLast: found.conceptIndex === found.topic.concepts.length - 1,
    otherTopics: topics
      .filter((topic) => topic.id !== found.topic.id)
      .map(({ id, title }) => ({ id, title })),
  };
}

/** A topic and where it is (B28). */
export interface TopicPlace {
  readonly topic: EditableTopic;
  readonly index: number;
  readonly isFirst: boolean;
  readonly isLast: boolean;
}

export function topicPlace(topics: Outline, topicId: string): TopicPlace | null {
  const index = topics.findIndex((topic) => topic.id === topicId);
  return index < 0
    ? null
    : { topic: topics[index], index, isFirst: index === 0, isLast: index === topics.length - 1 };
}
