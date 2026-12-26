/** One generation at a time per browser (ADR-0021 §10). */
export const SPEECH_LOCK = 'podcuaderno:speech';

export interface SpeechLock {
  release(): void;
}

type Locks = Pick<LockManager, 'request'>;

/**
 * Takes the speech lock if no other tab holds it; null when one does. The lock is held until
 * `release`, or until the tab closes.
 */
export function acquireSpeechLock(
  locks: Locks | undefined = globalThis.navigator?.locks,
): Promise<SpeechLock | null> {
  // Browsers without Web Locks (none that can run the voice) generate without the guard.
  if (!locks) return Promise.resolve({ release: () => {} });
  return new Promise((resolve, reject) => {
    locks
      .request(SPEECH_LOCK, { ifAvailable: true }, (lock) => {
        if (!lock) {
          resolve(null);
          return undefined;
        }
        return new Promise<void>((release) => resolve({ release: () => release() }));
      })
      .catch(reject);
  });
}
