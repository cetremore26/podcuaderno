/** About 4 KB of audio per character read: 16-bit mono WAV at 22 050 Hz (ADR-0021 §8). */
export const BYTES_PER_CHARACTER = 4000;

export function estimateAudioBytes(characters: number): number {
  return characters * BYTES_PER_CHARACTER;
}

type StorageApi = Pick<StorageManager, 'estimate' | 'persist' | 'getDirectory'>;

function storageApi(): StorageApi | undefined {
  return globalThis.navigator?.storage;
}

/** Bytes this site may still use, or null when the browser does not say. */
export async function freeBytes(
  storage: StorageApi | undefined = storageApi(),
): Promise<number | null> {
  try {
    const estimate = await storage?.estimate();
    if (estimate?.quota === undefined) return null;
    return Math.max(0, estimate.quota - (estimate.usage ?? 0));
  } catch {
    return null;
  }
}

/** Asks the browser not to clear the audio when space runs low (iOS may still decide). */
export async function requestPersistence(
  storage: StorageApi | undefined = storageApi(),
): Promise<boolean> {
  try {
    return (await storage?.persist()) ?? false;
  } catch {
    return false;
  }
}

/** WebAssembly, module workers and OPFS: what the generation needs (B35). */
export function canGenerateSpeech(scope: typeof globalThis = globalThis): boolean {
  return (
    typeof scope.WebAssembly === 'object' &&
    typeof scope.Worker === 'function' &&
    typeof scope.navigator?.storage?.getDirectory === 'function'
  );
}
