/** The email passed in the navigation state by the page that sent a link, or undefined. */
export function emailFromState(state: unknown): string | undefined {
  if (typeof state === 'object' && state !== null && 'email' in state) {
    const { email } = state;
    return typeof email === 'string' && email ? email : undefined;
  }
  return undefined;
}
