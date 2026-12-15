import { describe, expect, it } from 'vitest';
import { detectCapabilities, type CapabilityEnv } from './capabilities';

const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Mobile/15E148 Safari/604.1';

function fakeDirectory(): FileSystemDirectoryHandle {
  let data: Uint8Array<ArrayBuffer> = new Uint8Array();
  const handle = {
    createWritable: async () => ({
      write: async (chunk: Uint8Array<ArrayBuffer>) => void (data = chunk),
      close: async () => undefined,
    }),
    getFile: async () => new File([data], 'x'),
  };
  return {
    getFileHandle: async () => handle,
    removeEntry: async () => undefined,
  } as unknown as FileSystemDirectoryHandle;
}

function value(rows: { key: string; value: string }[], key: string): string | undefined {
  return rows.find((row) => row.key === key)?.value;
}

describe('detectCapabilities', () => {
  it('reports a capable, isolated browser', async () => {
    const env: CapabilityEnv = {
      isSecureContext: true,
      crossOriginIsolated: true,
      navigator: {
        userAgent: IPHONE_UA,
        hardwareConcurrency: 6,
        storage: {
          getDirectory: async () => fakeDirectory(),
          estimate: async () => ({ quota: 2 * 1_048_576 * 1024, usage: 1_048_576 }),
          persisted: async () => true,
        } as unknown as StorageManager,
        canShare: () => true,
        wakeLock: {} as WakeLock,
      },
      WebAssembly: { validate: () => true },
      SharedArrayBuffer: class {},
      AudioEncoder: { isConfigSupported: async (c) => ({ supported: c.sampleRate !== 22_050 }) },
      AudioContext: class {
        sampleRate = 48_000;
        async close() {}
      },
      OfflineAudioContext: class {},
      probeSyncAccessHandle: async () => true,
    };

    const rows = await detectCapabilities(env);

    expect(value(rows, 'browser')).toBe('Safari 26.2 (iOS 26.2)');
    expect(value(rows, 'isolated')).toBe('Sí');
    expect(value(rows, 'wasmThreads')).toBe('Sí');
    expect(value(rows, 'aac-22050-64')).toBe('No');
    expect(value(rows, 'aac-44100-64')).toBe('Sí');
    expect(value(rows, 'opfsWritable')).toBe('Sí');
    expect(value(rows, 'opfsSync')).toBe('Sí');
    expect(value(rows, 'quota')).toBe('2048');
    expect(value(rows, 'shareFiles')).toBe('Sí');
    expect(value(rows, 'audioRate')).toBe('48000');
  });

  it('reports a bare browser without failing', async () => {
    const rows = await detectCapabilities({
      isSecureContext: false,
      crossOriginIsolated: false,
      navigator: {
        userAgent: 'curl/8',
        canShare: () => {
          throw new Error('not allowed');
        },
      },
      WebAssembly: { validate: () => true },
      SharedArrayBuffer: class {},
    });
    expect(value(rows, 'secure')).toBe('No');
    expect(value(rows, 'wasmThreads')).toBe('No');
    expect(value(rows, 'webgpu')).toBe('No');
    expect(value(rows, 'aac-48000-48')).toBe('No');
    expect(value(rows, 'opfs')).toBe('No');
    expect(value(rows, 'quota')).toBe('n/d');
    expect(value(rows, 'shareFiles')).toBe('No');
    expect(value(rows, 'audioRate')).toBe('n/d');
    expect(value(rows, 'cores')).toBe('n/d');
  });
});
