import { isHighSurrogate, isLowSurrogate } from './firstWords';
import { UNTITLED_CONCEPT, UNTITLED_TOPIC } from './limits';
import { normalizeSpokenText, textToListen } from '@/core/audio/script/textToListen';
import type { EditableConcept, EditableTopic, Outline } from './types';

// Editing operations of HU-11 and HU-12 (ADR-0015). Each one returns a new outline and never changes its input;
// an unknown id or an impossible move returns the same outline.

const PARAGRAPH_BREAK = '\n\n';

export interface ConceptLocation {
  readonly topicIndex: number;
  readonly conceptIndex: number;
  readonly topic: EditableTopic;
  readonly concept: EditableConcept;
}

export function findConcept(topics: Outline, conceptId: string): ConceptLocation | null {
  for (let topicIndex = 0; topicIndex < topics.length; topicIndex++) {
    const topic = topics[topicIndex];
    const conceptIndex = topic.concepts.findIndex((concept) => concept.id === conceptId);
    if (conceptIndex >= 0) {
      return { topicIndex, conceptIndex, topic, concept: topic.concepts[conceptIndex] };
    }
  }
  return null;
}

function moveItem<T>(items: readonly T[], from: number, to: number): readonly T[] {
  const moved = [...items];
  const [item] = moved.splice(from, 1);
  moved.splice(to, 0, item);
  return moved;
}

function clampIndex(index: number, length: number): number {
  return Math.min(Math.max(index, 0), length);
}

function replaceTopic(
  topics: Outline,
  topicId: string,
  change: (topic: EditableTopic) => EditableTopic,
): Outline {
  return topics.some((topic) => topic.id === topicId)
    ? topics.map((topic) => (topic.id === topicId ? change(topic) : topic))
    : topics;
}

function replaceConcepts(
  topics: Outline,
  topicIndex: number,
  concepts: readonly EditableConcept[],
): Outline {
  return topics.map((topic, index) => (index === topicIndex ? { ...topic, concepts } : topic));
}

/** A new empty topic at the end, titled "Tema sin título". */
export function addTopic(topics: Outline, id: string, title: string = UNTITLED_TOPIC): Outline {
  return [...topics, { id, title, concepts: [] }];
}

export function renameTopic(topics: Outline, topicId: string, title: string): Outline {
  return replaceTopic(topics, topicId, (topic) => ({ ...topic, title }));
}

/** Deletes the topic with all its concepts. */
export function deleteTopic(topics: Outline, topicId: string): Outline {
  const remaining = topics.filter((topic) => topic.id !== topicId);
  return remaining.length === topics.length ? topics : remaining;
}

/** Moves a topic to the index it will have afterwards. */
export function moveTopic(topics: Outline, topicId: string, index: number): Outline {
  const from = topics.findIndex((topic) => topic.id === topicId);
  const to = clampIndex(index, topics.length - 1);
  return from < 0 || from === to ? topics : moveItem(topics, from, to);
}

/** A new empty concept at the end of the topic, titled "Concepto sin título". */
export function addConcept(
  topics: Outline,
  topicId: string,
  id: string,
  title: string = UNTITLED_CONCEPT,
): Outline {
  return replaceTopic(topics, topicId, (topic) => ({
    ...topic,
    concepts: [...topic.concepts, { id, title, text: '', spokenText: null }],
  }));
}

export type ConceptChanges = Partial<Pick<EditableConcept, 'title' | 'text' | 'spokenText'>>;

export function editConcept(topics: Outline, conceptId: string, changes: ConceptChanges): Outline {
  const found = findConcept(topics, conceptId);
  if (!found) {
    return topics;
  }
  const concepts = found.topic.concepts.map((concept) =>
    concept.id === conceptId ? { ...concept, ...changes } : concept,
  );
  return replaceConcepts(topics, found.topicIndex, concepts);
}

/** Sets how the concept should sound; null removes it so the text is listened to (HU-12). */
export function setSpokenText(
  topics: Outline,
  conceptId: string,
  spokenText: string | null,
): Outline {
  return editConcept(topics, conceptId, { spokenText });
}

/** True when deleting the concept loses something written, so it is confirmed first (ADR-0015). */
export function hasContent(concept: EditableConcept): boolean {
  return concept.text.trim() !== '' || normalizeSpokenText(concept.spokenText) !== null;
}

export function deleteConcept(topics: Outline, conceptId: string): Outline {
  const found = findConcept(topics, conceptId);
  if (!found) {
    return topics;
  }
  const concepts = found.topic.concepts.filter((concept) => concept.id !== conceptId);
  return replaceConcepts(topics, found.topicIndex, concepts);
}

/** Moves a concept to the index it will have afterwards in the target topic (the same one or another). */
export function moveConcept(
  topics: Outline,
  conceptId: string,
  targetTopicId: string,
  index: number,
): Outline {
  const found = findConcept(topics, conceptId);
  const targetIndex = topics.findIndex((topic) => topic.id === targetTopicId);
  if (!found || targetIndex < 0) {
    return topics;
  }
  if (targetIndex === found.topicIndex) {
    const to = clampIndex(index, found.topic.concepts.length - 1);
    return to === found.conceptIndex
      ? topics
      : replaceConcepts(
          topics,
          targetIndex,
          moveItem(found.topic.concepts, found.conceptIndex, to),
        );
  }
  const source = found.topic.concepts.filter((concept) => concept.id !== conceptId);
  const target = [...topics[targetIndex].concepts];
  target.splice(clampIndex(index, target.length), 0, found.concept);
  return replaceConcepts(replaceConcepts(topics, found.topicIndex, source), targetIndex, target);
}

function joinParagraphs(first: string, second: string): string {
  if (first === '' || second === '') {
    return first + second;
  }
  return first + PARAGRAPH_BREAK + second;
}

/** The concept after this one in its topic, or null when it is the last one. */
export function nextConcept(topics: Outline, conceptId: string): EditableConcept | null {
  const found = findConcept(topics, conceptId);
  return found?.topic.concepts[found.conceptIndex + 1] ?? null;
}

/**
 * Merges a concept with the next one of its topic (ADR-0015): it keeps its id and title, the texts are joined by a
 * blank line and, when either has a text to listen to, so are the texts that are listened to. The next one is
 * deleted. The last concept of a topic cannot be merged.
 */
export function mergeWithNext(topics: Outline, conceptId: string): Outline {
  const found = findConcept(topics, conceptId);
  const next = nextConcept(topics, conceptId);
  if (!found || !next) {
    return topics;
  }
  const first = found.concept;
  const bothListenedAsWritten =
    normalizeSpokenText(first.spokenText) === null && normalizeSpokenText(next.spokenText) === null;
  const merged: EditableConcept = {
    ...first,
    text: joinParagraphs(first.text, next.text),
    spokenText: bothListenedAsWritten
      ? null
      : joinParagraphs(textToListen(first).trim(), textToListen(next).trim()),
  };
  const concepts = found.topic.concepts
    .filter((concept) => concept.id !== next.id)
    .map((concept) => (concept.id === conceptId ? merged : concept));
  return replaceConcepts(topics, found.topicIndex, concepts);
}

/** True when the text can be cut at that offset: inside it and never between the halves of an emoji. */
export function canSplitAt(text: string, offset: number): boolean {
  return (
    offset > 0 &&
    offset < text.length &&
    !(isHighSurrogate(text.charCodeAt(offset - 1)) && isLowSurrogate(text.charCodeAt(offset)))
  );
}

/**
 * Splits a concept at the cursor (ADR-0015): it keeps the text before the offset and a new concept right below
 * receives the rest. The text to listen to stays in the original one.
 */
export function splitConcept(
  topics: Outline,
  conceptId: string,
  offset: number,
  newTitle: string,
  newId: string,
): Outline {
  const found = findConcept(topics, conceptId);
  if (!found || !canSplitAt(found.concept.text, offset)) {
    return topics;
  }
  const { concept } = found;
  const concepts = [...found.topic.concepts];
  concepts.splice(
    found.conceptIndex,
    1,
    { ...concept, text: concept.text.slice(0, offset).trimEnd() },
    { id: newId, title: newTitle, text: concept.text.slice(offset).trimStart(), spokenText: null },
  );
  return replaceConcepts(topics, found.topicIndex, concepts);
}
