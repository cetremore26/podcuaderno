import { requestJson } from '@/core/http/httpClient';
import { setAccessToken } from '@/core/http/session';
import type { Account } from '../model/types';

export function getAccount(): Promise<Account> {
  return requestJson<Account>('/account');
}

/**
 * Deletes the account with all its data after the student typed its email (HU-04, ADR-0017). The server closes
 * every session and clears the refresh cookie; the access token of this tab is forgotten here.
 */
export async function deleteAccount(email: string): Promise<void> {
  await requestJson<void>('/account/deletions', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
  setAccessToken(null);
}
