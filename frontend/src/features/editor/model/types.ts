/** A concept as the editor holds it; `spokenText` is how it should sound, or null to listen to the text (HU-12). */
export interface EditableConcept {
  readonly id: string;
  readonly title: string;
  readonly text: string;
  readonly spokenText: string | null;
}

export interface EditableTopic {
  readonly id: string;
  readonly title: string;
  readonly concepts: readonly EditableConcept[];
}

/** The topics of a notebook in order: what the editor changes and saves as one snapshot (ADR-0015). */
export type Outline = readonly EditableTopic[];

/** A notebook as GET /api/v1/notebooks/{id} returns it, with the version the next save sends back. */
export interface EditableNotebook {
  readonly id: string;
  readonly title: string;
  readonly updatedAt: string;
  readonly version: number;
  /** Characters listened to: the text to listen to of each concept, or else its text (RNF-11). */
  readonly characterCount: number;
  readonly topics: Outline;
}

/** Answer of PUT /api/v1/notebooks/{id}. */
export interface SavedNotebook {
  readonly id: string;
  readonly title: string;
  readonly updatedAt: string;
  readonly version: number;
  readonly characterCount: number;
}

/** Body of PUT /api/v1/notebooks/{id}. */
export interface NotebookRevision {
  readonly version: number;
  readonly topics: Outline;
}
