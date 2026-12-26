import { MAX_CHARACTERS, MAX_CONCEPTS, MAX_TITLE_LENGTH, MAX_TOPICS } from './limits';
import { textToListen } from '@/core/audio/script/textToListen';
import type { Outline } from './types';

/** Error under a title field (sketch B23), or undefined when the title can be saved. */
export function titleError(title: string): string | undefined {
  const trimmed = title.trim();
  if (trimmed === '') {
    return 'Escribe un título.';
  }
  return trimmed.length > MAX_TITLE_LENGTH ? 'Usa máximo 150 caracteres.' : undefined;
}

export interface OutlineSize {
  readonly topics: number;
  readonly concepts: number;
  /** Characters of the texts. */
  readonly textCharacters: number;
  /** Characters listened to: the text to listen to of each concept, or else its text. */
  readonly listenedCharacters: number;
  /** True when some concept has a text to listen to. */
  readonly hasSpokenText: boolean;
}

export function measure(topics: Outline): OutlineSize {
  let concepts = 0;
  let textCharacters = 0;
  let listenedCharacters = 0;
  let hasSpokenText = false;
  for (const topic of topics) {
    for (const concept of topic.concepts) {
      const listened = textToListen(concept);
      concepts++;
      textCharacters += concept.text.length;
      listenedCharacters += listened.length;
      hasSpokenText ||= listened !== concept.text;
    }
  }
  return { topics: topics.length, concepts, textCharacters, listenedCharacters, hasSpokenText };
}

/** Why the outline cannot be saved, checked before sending it (ADR-0015, level 1 of the limits). */
export type OutlineProblem = 'too-many-topics' | 'too-many-concepts' | 'too-long' | 'invalid-title';

export function outlineProblem(topics: Outline): OutlineProblem | null {
  const size = measure(topics);
  if (size.topics > MAX_TOPICS) {
    return 'too-many-topics';
  }
  if (size.concepts > MAX_CONCEPTS) {
    return 'too-many-concepts';
  }
  if (size.textCharacters > MAX_CHARACTERS || size.listenedCharacters > MAX_CHARACTERS) {
    return 'too-long';
  }
  const titles = topics.flatMap((topic) => [
    topic.title,
    ...topic.concepts.map((concept) => concept.title),
  ]);
  return titles.some((title) => titleError(title) !== undefined) ? 'invalid-title' : null;
}

export function canAddTopic(size: OutlineSize): boolean {
  return size.topics < MAX_TOPICS;
}

export function canAddConcept(size: OutlineSize): boolean {
  return size.concepts < MAX_CONCEPTS;
}
