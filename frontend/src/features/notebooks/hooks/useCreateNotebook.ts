import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createNotebook } from '../api/notebooksApi';
import type { NewNotebook } from '../model/types';
import { NOTEBOOKS_KEY } from './useNotebooks';

/** Creates an empty notebook ({ title }) or one with imported topics ({ title, topics }). */
export function useCreateNotebook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (notebook: NewNotebook) => createNotebook(notebook),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: NOTEBOOKS_KEY }),
  });
}
