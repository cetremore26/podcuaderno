/** A notebook as listed by GET /api/v1/notebooks (most recently modified first). */
export interface Notebook {
  readonly id: string;
  readonly title: string;
  /** ISO-8601 instant of the last change. */
  readonly updatedAt: string;
}

/** A concept as returned by GET /api/v1/notebooks/{id}; its text may be empty. */
export interface ConceptDetails {
  readonly id: string;
  readonly title: string;
  readonly text: string;
}

/** A topic with its concepts in order; it may have none. */
export interface TopicDetails {
  readonly id: string;
  readonly title: string;
  readonly concepts: readonly ConceptDetails[];
}

/** A notebook with its topics and concepts, as returned by GET /api/v1/notebooks/{id}. */
export interface NotebookDetails extends Notebook {
  /** Sum of the characters of every concept text (RNF-11). */
  readonly characterCount: number;
  readonly topics: readonly TopicDetails[];
}

/** A concept of a notebook about to be created (for example, confirmed from an import). */
export interface NewConcept {
  readonly title: string;
  readonly text: string;
}

export interface NewTopic {
  readonly title: string;
  readonly concepts: readonly NewConcept[];
}

/** Body of POST /api/v1/notebooks: without topics the notebook starts empty (HU-06). */
export interface NewNotebook {
  readonly title: string;
  readonly topics?: readonly NewTopic[];
}
