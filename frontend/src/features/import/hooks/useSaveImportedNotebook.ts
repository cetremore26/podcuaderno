import { useNavigate } from 'react-router';
import { notebookPagePath, useCreateNotebook } from '@/features/notebooks';
import { toNewNotebook } from '../model/toNewNotebook';
import type { ImportPreview } from '../model/types';

/** Creates the notebook confirmed in the preview and opens it (HU-07). */
export function useSaveImportedNotebook() {
  const navigate = useNavigate();
  const create = useCreateNotebook();

  function save(preview: ImportPreview, title: string) {
    create.mutate(toNewNotebook(preview, title), {
      onSuccess: (notebook) => navigate(notebookPagePath(notebook.id)),
    });
  }

  return {
    save,
    reset: create.reset,
    isPending: create.isPending,
    isError: create.isError,
    error: create.error,
  };
}
