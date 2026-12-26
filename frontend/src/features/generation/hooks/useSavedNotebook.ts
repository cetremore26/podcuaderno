import { useQuery } from '@tanstack/react-query';
import { ApiError } from '@/core/http/apiError';
import { notebookQueryKey } from '@/features/notebooks';
import { getSavedNotebook } from '../api/generationApi';

const MAX_RETRIES = 3;

function shouldRetry(failures: number, error: unknown): boolean {
  const clientError = error instanceof ApiError && error.problem.status < 500;
  return !clientError && failures < MAX_RETRIES;
}

/** The last saved version of the notebook, read when the audio page opens (ADR-0021 §13). */
export function useSavedNotebook(notebookId: string) {
  return useQuery({
    queryKey: [...notebookQueryKey(notebookId), 'audio'],
    queryFn: () => getSavedNotebook(notebookId),
    retry: shouldRetry,
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}
