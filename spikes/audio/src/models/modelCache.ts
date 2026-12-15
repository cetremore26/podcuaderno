import type { ModelFile } from './catalog';

/** Cache Storage bucket of the model files (works in the page and in workers). */
export const MODEL_CACHE = 'spike-audio-models-v1';

export interface DownloadReport {
  readonly bytes: number;
  readonly seconds: number;
  readonly fromCache: boolean;
}

export type Progress = (loaded: number, total: number) => void;

export async function sha256Hex(data: BufferSource): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Reads a body into one buffer of the expected size, reporting progress as it goes. */
export async function readWithProgress(
  body: ReadableStream<Uint8Array>,
  expectedBytes: number,
  onProgress: Progress,
): Promise<Uint8Array<ArrayBuffer>> {
  let buffer = new Uint8Array(expectedBytes);
  let loaded = 0;
  const reader = body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (loaded + value.length > buffer.length) {
      const bigger = new Uint8Array(Math.max(buffer.length * 2, loaded + value.length));
      bigger.set(buffer.subarray(0, loaded));
      buffer = bigger;
    }
    buffer.set(value, loaded);
    loaded += value.length;
    onProgress(loaded, expectedBytes);
  }
  return loaded === buffer.length ? buffer : buffer.slice(0, loaded);
}

export async function isCached(file: ModelFile): Promise<boolean> {
  const cache = await caches.open(MODEL_CACHE);
  return (await cache.match(file.url)) !== undefined;
}

/**
 * Downloads a model file once, checks its SHA-256 and keeps it in Cache Storage. A file whose hash
 * does not match is never stored.
 */
export async function ensureCached(
  file: ModelFile,
  onProgress: Progress = () => {},
): Promise<DownloadReport> {
  const cache = await caches.open(MODEL_CACHE);
  if (await cache.match(file.url)) return { bytes: file.bytes, seconds: 0, fromCache: true };
  const started = performance.now();
  const response = await fetch(file.url, { mode: 'cors', credentials: 'omit' });
  if (!response.ok || !response.body)
    throw new Error(`Descarga fallida (${response.status}) ${file.url}`);
  const data = await readWithProgress(response.body, file.bytes, onProgress);
  const hash = await sha256Hex(data);
  if (hash !== file.sha256)
    throw new Error(`El archivo descargado no coincide con su SHA-256: ${file.url}`);
  await cache.put(
    file.url,
    new Response(data, {
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Length': String(data.length),
      },
    }),
  );
  return { bytes: data.length, seconds: (performance.now() - started) / 1000, fromCache: false };
}

/** The bytes of a cached model file (downloading it first if needed). */
export async function loadModelFile(file: ModelFile): Promise<ArrayBuffer> {
  await ensureCached(file);
  const cache = await caches.open(MODEL_CACHE);
  const response = await cache.match(file.url);
  if (!response) throw new Error(`El modelo no está en la caché: ${file.url}`);
  return response.arrayBuffer();
}

export async function forget(file: ModelFile): Promise<void> {
  const cache = await caches.open(MODEL_CACHE);
  await cache.delete(file.url);
}
