import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getAccessToken } from '@/core/http/session';
import { deleteNotebookAudio } from '@/features/generation';
import { deleteNotebook } from '../api/notebooksApi';
import { NOTEBOOKS_KEY } from './useNotebooks';

export function useDeleteNotebook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteNotebook,
    // The notebook's audio on this device goes with it (B39).
    onSuccess: async (_result, notebookId) => {
      const subject = getAccessToken()?.subject;
      if (subject) {
        await deleteNotebookAudio(subject, notebookId);
      }
    },
    // Also after a 404: the list must drop a notebook deleted elsewhere.
    onSettled: () => queryClient.invalidateQueries({ queryKey: NOTEBOOKS_KEY }),
  });
}
