import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { getAccessToken } from '@/core/http/session';
import { browserDraftStore } from '@/core/storage/draftStore';
import { logOut } from '../api/authApi';

/**
 * Forgets the unsaved notebook changes this device keeps for the user (ADR-0015). Again on the next task: the
 * open editor closes when the session ends and keeps what it had as a draft.
 */
function forgetDrafts(subject: string | undefined): void {
  if (subject === undefined) {
    return;
  }
  const drafts = browserDraftStore();
  drafts.removeAllOf(subject);
  setTimeout(() => drafts.removeAllOf(subject), 0);
}

/**
 * Ends the session and drops every cached query and the unsaved notebook changes of this device, so no data of
 * this user stays behind.
 */
export function useLogout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: async () => {
      const subject = getAccessToken()?.subject;
      try {
        await logOut();
      } finally {
        forgetDrafts(subject);
      }
    },
    onSettled: () => {
      queryClient.clear();
      void navigate('/iniciar-sesion', { replace: true });
    },
  });
}
