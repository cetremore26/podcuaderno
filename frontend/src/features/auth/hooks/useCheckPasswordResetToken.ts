import { checkPasswordResetToken } from '../api/authApi';
import { useMutationOnce } from './useMutationOnce';

/** Checks the link as soon as it is opened, so an expired one is reported before typing (HU-03). */
export function useCheckPasswordResetToken(token: string | null) {
  return useMutationOnce(checkPasswordResetToken, token);
}
