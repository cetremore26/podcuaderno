/** A notebook as listed by GET /api/v1/notebooks (most recently modified first). */
export interface Notebook {
  readonly id: string;
  readonly title: string;
  /** ISO-8601 instant of the last change. */
  readonly updatedAt: string;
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
