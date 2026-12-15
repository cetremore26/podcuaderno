import { useQuery } from '@tanstack/react-query';
import { ApiError } from '@/core/http/apiError';
import { notebookQueryKey } from '@/features/notebooks';
import { getEditableNotebook } from '../api/editorApi';

const MAX_RETRIES = 3;

/** Client errors (a missing notebook, a malformed id) do not change by retrying: show them at once. */
function shouldRetry(failures: number, error: unknown): boolean {
  const clientError = error instanceof ApiError && error.problem.status < 500;
  return !clientError && failures < MAX_RETRIES;
}

/**
 * The notebook to edit. It is read fresh every time the editor opens (nothing kept after leaving) and never
 * refetched behind its back: from then on the editor owns the contents and saves them (ADR-0015).
 */
export function useEditableNotebook(notebookId: string) {
  return useQuery({
    queryKey: notebookQueryKey(notebookId),
    queryFn: () => getEditableNotebook(notebookId),
    retry: shouldRetry,
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}
