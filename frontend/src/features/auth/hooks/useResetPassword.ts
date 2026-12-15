import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { resetPassword } from '../api/authApi';
import type { Notice } from '../model/notices';

/** Sets the new password; every session was closed, so the cached data goes and the login says it worked. */
export function useResetPassword() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: resetPassword,
    onSuccess: () => {
      queryClient.removeQueries();
      const notice: Notice = 'password-changed';
      return navigate('/iniciar-sesion', { replace: true, state: { notice } });
    },
  });
}
