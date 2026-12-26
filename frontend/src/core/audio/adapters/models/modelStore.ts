import type { ModelFile } from '@/core/audio/models/catalog';

/** Cache Storage bucket of the voice models; works in the page and in workers (ADR-0021). */
export const MODEL_CACHE = 'podcuaderno-models-v1';

/** The download failed: no network, or Hugging Face answered with an error. */
export class ModelDownloadError extends Error {
  constructor(url: string, cause?: unknown) {
    super(`No se pudo descargar ${url}`, { cause });
    this.name = 'ModelDownloadError';
  }
}

/** The file arrived with another size or SHA-256: it is not kept. */
export class ModelIntegrityError extends Error {
  constructor(url: string) {
    super(`El archivo descargado no coincide con su SHA-256: ${url}`);
    this.name = 'ModelIntegrityError';
  }
}

/** Bytes downloaded so far out of the bytes still missing when the download started. */
export type DownloadProgress = (loaded: number, total: number) => void;

export interface ModelStoreDependencies {
  readonly fetch: (url: string, init: RequestInit) => Promise<Response>;
  readonly caches: () => CacheStorage;
  readonly digest: (data: Uint8Array<ArrayBuffer>) => Promise<string>;
}

async function sha256Hex(data: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

const browser: ModelStoreDependencies = {
  // The only network access of core/audio: the voice models from Hugging Face (docs/05 §6.2, rule 1).
  fetch: (url, init) => fetch(url, init),
  caches: () => caches,
  digest: sha256Hex,
};

/** Reads a body into one buffer, reporting each piece; a body longer than expected is cut short. */
async function readBody(
  body: ReadableStream<Uint8Array>,
  expectedBytes: number,
  onChunk: (bytes: number) => void,
): Promise<Uint8Array<ArrayBuffer> | null> {
  const buffer = new Uint8Array(expectedBytes);
  let loaded = 0;
  const reader = body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (loaded + value.length > expectedBytes) {
      await reader.cancel();
      return null;
    }
    buffer.set(value, loaded);
    loaded += value.length;
    onChunk(value.length);
  }
  return loaded === expectedBytes ? buffer : null;
}

/**
 * Downloads the files of a voice once, checks their size and SHA-256 and keeps them in Cache
 * Storage under their URL, which carries the revision. A file that does not match is never kept.
 */
export class ModelStore {
  private readonly dependencies: ModelStoreDependencies;

  constructor(dependencies: ModelStoreDependencies = browser) {
    this.dependencies = dependencies;
  }

  private open(): Promise<Cache> {
    return this.dependencies.caches().open(MODEL_CACHE);
  }

  async isCached(file: ModelFile): Promise<boolean> {
    return (await (await this.open()).match(file.url)) !== undefined;
  }

  /** Bytes still to download before the voice can be used; 0 when it is all here. */
  async missingBytes(files: readonly ModelFile[]): Promise<number> {
    let missing = 0;
    for (const file of files) if (!(await this.isCached(file))) missing += file.bytes;
    return missing;
  }

  /** Downloads the missing files one after another, reporting the progress of all of them. */
  async ensure(
    files: readonly ModelFile[],
    onProgress: DownloadProgress = () => {},
  ): Promise<void> {
    const cache = await this.open();
    const missing: ModelFile[] = [];
    for (const file of files) if ((await cache.match(file.url)) === undefined) missing.push(file);
    const total = missing.reduce((sum, file) => sum + file.bytes, 0);
    let loaded = 0;
    for (const file of missing) {
      const data = await this.download(file, (bytes) => {
        loaded += bytes;
        onProgress(loaded, total);
      });
      await cache.put(
        file.url,
        new Response(data, {
          headers: {
            'Content-Type': 'application/octet-stream',
            'Content-Length': String(data.length),
          },
        }),
      );
    }
  }

  /** The bytes of a file that is already kept. */
  async load(file: ModelFile): Promise<ArrayBuffer> {
    const response = await (await this.open()).match(file.url);
    if (!response) throw new Error(`El modelo no está guardado: ${file.url}`);
    return response.arrayBuffer();
  }

  /** Forgets every downloaded voice. */
  async clear(): Promise<void> {
    await this.dependencies.caches().delete(MODEL_CACHE);
  }

  private async download(
    file: ModelFile,
    onChunk: (bytes: number) => void,
  ): Promise<Uint8Array<ArrayBuffer>> {
    let response: Response;
    try {
      response = await this.dependencies.fetch(file.url, { mode: 'cors', credentials: 'omit' });
    } catch (error) {
      throw new ModelDownloadError(file.url, error);
    }
    if (!response.ok || !response.body) throw new ModelDownloadError(file.url);
    let data: Uint8Array<ArrayBuffer> | null;
    try {
      data = await readBody(response.body, file.bytes, onChunk);
    } catch (error) {
      throw new ModelDownloadError(file.url, error);
    }
    if (data === null || (await this.dependencies.digest(data)) !== file.sha256) {
      throw new ModelIntegrityError(file.url);
    }
    return data;
  }
}
