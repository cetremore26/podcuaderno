import { requestJson } from '@/core/http/httpClient';
import type { ImportPreview } from '../model/types';

/** Previews pasted notes (JSON). Nothing is stored. */
export function importText(text: string): Promise<ImportPreview> {
  return requestJson<ImportPreview>('/imports', { method: 'POST', body: JSON.stringify({ text }) });
}

/** Previews a .txt or .md file (multipart, part "file"). Nothing is stored. */
export function importFile(file: File): Promise<ImportPreview> {
  const form = new FormData();
  form.append('file', file);
  return requestJson<ImportPreview>('/imports', { method: 'POST', body: form });
}
