/** Notices a page leaves in the navigation state for the next one (sketch B17). */
export type Notice = 'password-changed';

export function noticeFromState(state: unknown): Notice | undefined {
  if (typeof state === 'object' && state !== null && 'notice' in state) {
    return state.notice === 'password-changed' ? 'password-changed' : undefined;
  }
  return undefined;
}
