import { browserDraftStore } from '@/core/storage/draftStore';

export { NotebookEditorPage } from './components/NotebookEditorPage';

/** True when this user has notebook changes kept on this device that the server has not confirmed yet. */
export function hasEditorDrafts(subject: string): boolean {
  return browserDraftStore().hasAnyOf(subject);
}

/** Forgets the unsaved notebook changes this device keeps for that user (account deleted, ADR-0015). */
export function clearEditorDrafts(subject: string): void {
  browserDraftStore().removeAllOf(subject);
}
