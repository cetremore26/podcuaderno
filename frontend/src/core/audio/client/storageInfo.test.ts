import { describe, expect, it } from 'vitest';
import {
  canGenerateSpeech,
  estimateAudioBytes,
  freeBytes,
  requestPersistence,
} from './storageInfo';

function storage(overrides: Partial<StorageManager>): StorageManager {
  return {
    estimate: () => Promise.resolve({ quota: 1000, usage: 400 }),
    persist: () => Promise.resolve(true),
    getDirectory: () => Promise.reject(new Error('x')),
    ...overrides,
  } as StorageManager;
}

describe('storageInfo', () => {
  it('estimates about 4 KB per character', () => {
    expect(estimateAudioBytes(20_000)).toBe(80_000_000);
  });

  it('tells the free space when the browser knows it', async () => {
    expect(await freeBytes(storage({}))).toBe(600);
    expect(await freeBytes(storage({ estimate: () => Promise.resolve({ quota: 10 }) }))).toBe(10);
    expect(
      await freeBytes(storage({ estimate: () => Promise.resolve({ quota: 10, usage: 20 }) })),
    ).toBe(0);
    expect(await freeBytes(storage({ estimate: () => Promise.resolve({}) }))).toBeNull();
    expect(await freeBytes(storage({ estimate: () => Promise.reject(new Error('x')) }))).toBeNull();
    expect(await freeBytes(undefined)).toBeNull();
    await expect(freeBytes()).resolves.not.toBeUndefined();
  });

  it('asks for persistent storage without failing', async () => {
    expect(await requestPersistence(storage({}))).toBe(true);
    expect(
      await requestPersistence(storage({ persist: () => Promise.reject(new Error('x')) })),
    ).toBe(false);
    expect(await requestPersistence(undefined)).toBe(false);
    await expect(requestPersistence()).resolves.toBeTypeOf('boolean');
  });

  it('knows whether the browser can generate the voice', () => {
    const able = {
      WebAssembly: {},
      Worker: function Worker() {},
      navigator: { storage: { getDirectory: () => Promise.resolve() } },
    } as unknown as typeof globalThis;
    expect(canGenerateSpeech(able)).toBe(true);
    expect(canGenerateSpeech({ ...able, navigator: {} } as typeof globalThis)).toBe(false);
    expect(canGenerateSpeech({ ...able, Worker: undefined } as unknown as typeof globalThis)).toBe(
      false,
    );
    expect(
      canGenerateSpeech({ ...able, WebAssembly: undefined } as unknown as typeof globalThis),
    ).toBe(false);
    expect(canGenerateSpeech()).toBeTypeOf('boolean');
  });
});
