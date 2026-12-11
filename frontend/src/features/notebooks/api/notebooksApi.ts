import { requestJson } from '@/core/http/httpClient';
import type { NewNotebook, Notebook, NotebookDetails } from '../model/types';

const BASE = '/notebooks';

function notebookPath(id: string): string {
  return `${BASE}/${encodeURIComponent(id)}`;
}

export function listNotebooks(): Promise<Notebook[]> {
  return requestJson<Notebook[]>(BASE);
}

/** A notebook with its topics and concepts in order; 404 when it does not exist or belongs to someone else. */
export function getNotebook(id: string): Promise<NotebookDetails> {
  return requestJson<NotebookDetails>(notebookPath(id));
}

/** Creates an empty notebook, or one with the topics confirmed from an import (HU-07). */
export function createNotebook({ title, topics }: NewNotebook): Promise<Notebook> {
  const body = topics === undefined ? { title } : { title, topics };
  return requestJson<Notebook>(BASE, { method: 'POST', body: JSON.stringify(body) });
}

export interface RenameNotebook {
  readonly id: string;
  readonly title: string;
}

export function renameNotebook({ id, title }: RenameNotebook): Promise<Notebook> {
  return requestJson<Notebook>(notebookPath(id), {
    method: 'PATCH',
    body: JSON.stringify({ title }),
  });
}

/** Deletes the notebook with its topics and concepts. */
export function deleteNotebook(id: string): Promise<void> {
  return requestJson<void>(notebookPath(id), { method: 'DELETE' });
}
