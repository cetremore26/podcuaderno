import { requestJson } from '@/core/http/httpClient';
import type { SavedNotebook } from '../model/types';

/** The last saved version of the notebook; 404 when it does not exist or belongs to someone else. */
export function getSavedNotebook(id: string): Promise<SavedNotebook> {
  return requestJson<SavedNotebook>(`/notebooks/${encodeURIComponent(id)}`);
}
