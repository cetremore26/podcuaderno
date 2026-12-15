/** Notices a page leaves in the navigation state for the next one (sketches B17 and B31). */
export type Notice = 'password-changed' | 'account-deleted';

const NOTICES: readonly Notice[] = ['password-changed', 'account-deleted'];

export function noticeFromState(state: unknown): Notice | undefined {
  if (typeof state === 'object' && state !== null && 'notice' in state) {
    return NOTICES.find((notice) => notice === state.notice);
  }
  return undefined;
}
