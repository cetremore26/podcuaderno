import { useQuery } from '@tanstack/react-query';
import { getAccount } from '../api/accountApi';

export const ACCOUNT_KEY = ['account'] as const;

export function useAccount() {
  return useQuery({ queryKey: ACCOUNT_KEY, queryFn: getAccount });
}
