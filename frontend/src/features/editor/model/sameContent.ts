import { normalizeSpokenText } from '@/core/audio/script/textToListen';
import type { EditableConcept, EditableTopic, Outline } from './types';

/**
 * The outline as the server stores it: titles and texts to listen to without surrounding spaces, and a blank
 * text to listen to as none (backend Title and SpokenText). This is what the editor sends.
 */
export function normalizeOutline(topics: Outline): EditableTopic[] {
  return topics.map((topic) => ({
    id: topic.id,
    title: topic.title.trim(),
    concepts: topic.concepts.map((concept): EditableConcept => ({
      id: concept.id,
      title: concept.title.trim(),
      text: concept.text,
      spokenText: normalizeSpokenText(concept.spokenText),
    })),
  }));
}

function sameConcept(a: EditableConcept, b: EditableConcept): boolean {
  return (
    a.id === b.id &&
    a.title.trim() === b.title.trim() &&
    a.text === b.text &&
    normalizeSpokenText(a.spokenText) === normalizeSpokenText(b.spokenText)
  );
}

function sameTopic(a: EditableTopic, b: EditableTopic): boolean {
  return (
    a.id === b.id &&
    a.title.trim() === b.title.trim() &&
    a.concepts.length === b.concepts.length &&
    a.concepts.every((concept, index) => sameConcept(concept, b.concepts[index]))
  );
}

/** True when both outlines would be stored the same: same ids, order, titles, texts and texts to listen to. */
export function sameContent(a: Outline, b: Outline): boolean {
  return (
    a === b || (a.length === b.length && a.every((topic, index) => sameTopic(topic, b[index])))
  );
}
