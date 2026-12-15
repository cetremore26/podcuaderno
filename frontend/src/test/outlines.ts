// Builders of editor outlines for the tests (the shapes of features/editor/model/types.ts).

export interface TestConcept {
  readonly id: string;
  readonly title: string;
  readonly text: string;
  readonly spokenText: string | null;
}

export interface TestTopic {
  readonly id: string;
  readonly title: string;
  readonly concepts: readonly TestConcept[];
}

/** A concept titled "Título {id}"; text and text to listen to are optional. */
export function concept(id: string, text = '', spokenText: string | null = null): TestConcept {
  return { id, title: `Título ${id}`, text, spokenText };
}

/** A topic titled "Tema {id}". */
export function topic(id: string, ...concepts: TestConcept[]): TestTopic {
  return { id, title: `Tema ${id}`, concepts };
}

/** The ids of every topic and its concepts, for short assertions: "t1: a b | t2: c". */
export function shape(topics: readonly TestTopic[]): string {
  return topics.map((t) => `${t.id}:${t.concepts.map((c) => ` ${c.id}`).join('')}`).join(' | ');
}
