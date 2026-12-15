import { useQuery } from '@tanstack/react-query';
import { listNotebooks } from '../api/notebooksApi';

export const NOTEBOOKS_KEY = ['notebooks'] as const;

/** Key of one notebook with its contents, under the list key so changes to the list also refresh it. */
export function notebookQueryKey(notebookId: string) {
  return [...NOTEBOOKS_KEY, notebookId] as const;
}

export function useNotebooks() {
  return useQuery({ queryKey: NOTEBOOKS_KEY, queryFn: listNotebooks });
}
