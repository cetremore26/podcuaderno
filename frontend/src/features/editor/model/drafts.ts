import type { DraftStore } from '@/core/storage/draftStore';
import type { Draft, NotebookDrafts } from './autosave';
import type { EditableConcept, EditableTopic, Outline } from './types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isConcept(value: unknown): value is EditableConcept {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.text === 'string' &&
    (value.spokenText === null || typeof value.spokenText === 'string')
  );
}

function isTopic(value: unknown): value is EditableTopic {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    Array.isArray(value.concepts) &&
    value.concepts.every(isConcept)
  );
}

/** The outline of a stored draft, or null when the stored value is not one (another version, tampering). */
export function outlineOf(value: unknown): Outline | null {
  return Array.isArray(value) && value.every(isTopic) ? value : null;
}

/** The draft of one notebook of one user (ADR-0015: `podcuaderno:draft:{sub}:{notebookId}`). */
export function notebookDrafts(
  store: DraftStore,
  subject: string,
  notebookId: string,
): NotebookDrafts & { load(): Draft | null } {
  return {
    load() {
      const stored = store.load(subject, notebookId);
      const topics = stored ? outlineOf(stored.topics) : null;
      return stored && topics ? { baseVersion: stored.baseVersion, topics } : null;
    },
    save(draft) {
      return store.save(subject, notebookId, { ...draft, savedAt: Date.now() });
    },
    remove() {
      store.remove(subject, notebookId);
    },
  };
}
