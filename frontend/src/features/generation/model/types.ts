import type { NotebookForSpeech } from '@/core/audio/script/types';

/** GET /api/v1/notebooks/{id}: the saved notebook (ADR-0021 §13); only what the voice needs. */
export interface SavedNotebook extends NotebookForSpeech {
  readonly updatedAt: string;
}
