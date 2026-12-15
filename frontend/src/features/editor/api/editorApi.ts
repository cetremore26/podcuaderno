import { requestJson } from '@/core/http/httpClient';
import type { EditableNotebook, NotebookRevision, SavedNotebook } from '../model/types';

function notebookPath(id: string): string {
  return `/notebooks/${encodeURIComponent(id)}`;
}

/** The notebook with its topics, concepts and version; 404 when it does not exist or belongs to someone else. */
export function getEditableNotebook(id: string): Promise<EditableNotebook> {
  return requestJson<EditableNotebook>(notebookPath(id));
}

/**
 * Saves every topic and concept (ADR-0015). 409 conflict notebook-changed when the notebook was saved elsewhere
 * after `version`; an exact retry answers 200.
 */
export function saveNotebook(
  id: string,
  revision: NotebookRevision,
  signal?: AbortSignal,
): Promise<SavedNotebook> {
  return requestJson<SavedNotebook>(notebookPath(id), {
    method: 'PUT',
    body: JSON.stringify(revision),
    signal,
  });
}
