import { describe, expect, it } from 'vitest';
import { acquireSpeechLock, SPEECH_LOCK } from './generationLock';

/** Web Locks in memory: one holder per name. */
function fakeLocks() {
  const held = new Set<string>();
  return {
    held,
    request(
      name: string,
      _options: LockOptions,
      callback: (lock: Lock | null) => Promise<void> | undefined,
    ): Promise<unknown> {
      if (held.has(name)) return Promise.resolve(callback(null));
      held.add(name);
      return Promise.resolve(callback({ name, mode: 'exclusive' } as Lock)).then(() => {
        held.delete(name);
      });
    },
  } as unknown as Pick<LockManager, 'request'> & { held: Set<string> };
}

describe('acquireSpeechLock', () => {
  it('lets one tab generate at a time and frees the lock on release', async () => {
    const locks = fakeLocks();
    const first = await acquireSpeechLock(locks);
    expect(first).not.toBeNull();
    expect(locks.held.has(SPEECH_LOCK)).toBe(true);
    expect(await acquireSpeechLock(locks)).toBeNull();
    first!.release();
    await Promise.resolve();
    await Promise.resolve();
    expect(locks.held.has(SPEECH_LOCK)).toBe(false);
    expect(await acquireSpeechLock(locks)).not.toBeNull();
  });

  it('generates without the guard where Web Locks are missing', async () => {
    const lock = await acquireSpeechLock(undefined);
    expect(() => lock?.release()).not.toThrow();
  });

  it('passes on a failure of the lock manager', async () => {
    const broken = { request: () => Promise.reject(new Error('locks')) } as unknown as Pick<
      LockManager,
      'request'
    >;
    await expect(acquireSpeechLock(broken)).rejects.toThrow('locks');
  });
});
