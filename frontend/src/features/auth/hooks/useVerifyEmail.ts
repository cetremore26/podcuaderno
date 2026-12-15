import { confirmEmail } from '../api/authApi';
import { useMutationOnce } from './useMutationOnce';

/** Confirms the email once per page view (the backend is idempotent anyway). */
export function useVerifyEmail(token: string | null) {
  return useMutationOnce(confirmEmail, token);
}
