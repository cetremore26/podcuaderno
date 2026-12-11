import { useQuery } from '@tanstack/react-query';
import { ApiError } from '@/core/http/apiError';
import { getNotebook } from '../api/notebooksApi';
import { NOTEBOOKS_KEY } from './useNotebooks';

const MAX_RETRIES = 3;

/** Client errors (a missing notebook, a malformed id) do not change by retrying: show them at once. */
function shouldRetry(failures: number, error: unknown): boolean {
  const clientError = error instanceof ApiError && error.problem.status < 500;
  return !clientError && failures < MAX_RETRIES;
}

export function useNotebook(notebookId: string) {
  return useQuery({
    queryKey: [...NOTEBOOKS_KEY, notebookId],
    queryFn: () => getNotebook(notebookId),
    retry: shouldRetry,
  });
}
