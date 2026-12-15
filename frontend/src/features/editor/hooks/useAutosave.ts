import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { browserDraftStore } from '@/core/storage/draftStore';
import { NOTEBOOKS_KEY } from '@/features/notebooks';
import { getEditableNotebook, saveNotebook } from '../api/editorApi';
import { AutosaveQueue, type Draft, type SaveDetail, type SaveState } from '../model/autosave';
import { notebookDrafts } from '../model/drafts';
import type { EditableNotebook } from '../model/types';

/** A save that takes longer is abandoned and retried (ADR-0015). */
const SAVE_TIMEOUT_MS = 15_000;

export interface SaveStatus {
  readonly state: SaveState;
  readonly detail: SaveDetail;
}

/** The notebook as the server sent it and the unsaved changes this device kept for it, if any. */
export interface OpenedNotebook {
  readonly notebook: EditableNotebook;
  readonly draft: Draft | null;
}

/** Reads the draft of this notebook kept on this device by an earlier visit (ADR-0015). */
export function openNotebook(notebook: EditableNotebook, subject: string): OpenedNotebook {
  return { notebook, draft: notebookDrafts(browserDraftStore(), subject, notebook.id).load() };
}

/**
 * Connects the {@link AutosaveQueue} of the open notebook with the API, the drafts of this device and the browser
 * events: "online" retries at once, and hiding or closing the page keeps the unsaved changes as a draft. A draft
 * left by an earlier visit is resumed: sent, or a conflict when the notebook changed elsewhere since.
 */
export function useAutosave({ notebook, draft }: OpenedNotebook, subject: string) {
  const queryClient = useQueryClient();
  const queueRef = useRef<AutosaveQueue | null>(null);
  const [status, setStatus] = useState<SaveStatus>({ state: 'saved', detail: {} });

  useEffect(() => {
    const queue = new AutosaveQueue(
      {
        save: async (revision) => {
          const saved = await saveNotebook(
            notebook.id,
            revision,
            AbortSignal.timeout(SAVE_TIMEOUT_MS),
          );
          // "Mis cuadernos" shows when each notebook changed.
          void queryClient.invalidateQueries({ queryKey: NOTEBOOKS_KEY, exact: true });
          return saved;
        },
        fetchLatest: () => getEditableNotebook(notebook.id),
        drafts: notebookDrafts(browserDraftStore(), subject, notebook.id),
        isOnline: () => navigator.onLine,
        onState: (state, detail) => setStatus({ state, detail }),
      },
      { version: notebook.version, topics: notebook.topics },
    );
    queueRef.current = queue;
    if (draft) {
      queue.recover(draft);
    }

    const retryNow = () => queue.retryNow();
    const keepDraft = () => queue.flushDraft();
    const keepDraftWhenHidden = () => {
      if (document.visibilityState === 'hidden') {
        queue.flushDraft();
      }
    };
    globalThis.addEventListener('online', retryNow);
    globalThis.addEventListener('pagehide', keepDraft);
    document.addEventListener('visibilitychange', keepDraftWhenHidden);
    return () => {
      globalThis.removeEventListener('online', retryNow);
      globalThis.removeEventListener('pagehide', keepDraft);
      document.removeEventListener('visibilitychange', keepDraftWhenHidden);
      queue.leave();
      queueRef.current = null;
    };
  }, [notebook, draft, subject, queryClient]);

  return { status, queueRef };
}
