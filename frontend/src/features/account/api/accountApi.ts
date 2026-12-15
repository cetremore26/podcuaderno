import { requestJson } from '@/core/http/httpClient';
import type { Account } from '../model/types';

export function getAccount(): Promise<Account> {
  return requestJson<Account>('/account');
}
