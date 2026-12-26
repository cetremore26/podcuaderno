import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { getAccessToken } from '@/core/http/session';
import { clearEditorDrafts } from '@/features/editor';
import { deleteUserAudio } from '@/features/generation';
import { deleteAccount } from '../api/accountApi';

/**
 * Deletes the account and leaves nothing of it on this device: no token, no cached data, no unsaved notebook
 * changes and no generated audio. Then the home page says it is done (sketch B31).
 */
export function useDeleteAccount() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: async (email: string) => {
      const subject = getAccessToken()?.subject;
      await deleteAccount(email);
      return subject;
    },
    onSuccess: (subject) => {
      queryClient.clear();
      if (subject) {
        clearEditorDrafts(subject);
        void deleteUserAudio(subject);
      }
      void navigate('/', { replace: true, state: { notice: 'account-deleted' } });
    },
  });
}
