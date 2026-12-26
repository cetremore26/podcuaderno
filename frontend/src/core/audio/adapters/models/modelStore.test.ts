// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import type { ModelFile } from '@/core/audio/models/catalog';
import {
  MODEL_CACHE,
  ModelDownloadError,
  ModelIntegrityError,
  ModelStore,
  type ModelStoreDependencies,
} from './modelStore';

async function sha256(data: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function model(
  name: string,
  content: string,
): Promise<{ file: ModelFile; data: Uint8Array<ArrayBuffer> }> {
  const data = new TextEncoder().encode(content);
  return {
    file: {
      url: `https://huggingface.co/r/${name}`,
      bytes: data.length,
      sha256: await sha256(data),
    },
    data,
  };
}

/** Cache Storage in memory. */
function fakeCaches() {
  const buckets = new Map<string, Map<string, Response>>();
  const storage = {
    open: (name: string) => {
      const bucket = buckets.get(name) ?? new Map<string, Response>();
      buckets.set(name, bucket);
      return Promise.resolve({
        match: (url: string) => Promise.resolve(bucket.get(url)?.clone()),
        put: (url: string, response: Response) => {
          bucket.set(url, response);
          return Promise.resolve();
        },
      } as unknown as Cache);
    },
    delete: (name: string) => Promise.resolve(buckets.delete(name)),
  } as unknown as CacheStorage;
  return { storage, buckets };
}

/** A body that arrives in pieces of `size` bytes. */
function streamed(data: Uint8Array, size = 2): Response {
  return new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        for (let offset = 0; offset < data.length; offset += size) {
          controller.enqueue(data.slice(offset, offset + size));
        }
        controller.close();
      },
    }),
  );
}

function store(fetch: ModelStoreDependencies['fetch']) {
  const caches = fakeCaches();
  const dependencies: ModelStoreDependencies = {
    fetch,
    caches: () => caches.storage,
    digest: sha256,
  };
  return { store: new ModelStore(dependencies), caches };
}

const config = await model('tts.json', '{"ae":1}');
const style = await model('F3.json', '{"style":[1,2,3]}');

describe('ModelStore', () => {
  it('downloads the missing files, reports the progress of all of them and keeps them', async () => {
    const fetch = vi.fn((url: string) =>
      Promise.resolve(streamed(url === config.file.url ? config.data : style.data)),
    );
    const { store: models } = store(fetch);
    const progress: [number, number][] = [];

    expect(await models.missingBytes([config.file, style.file])).toBe(
      config.data.length + style.data.length,
    );
    await models.ensure([config.file, style.file], (loaded, total) =>
      progress.push([loaded, total]),
    );

    const total = config.data.length + style.data.length;
    expect(progress.at(-1)).toEqual([total, total]);
    expect(progress.length).toBeGreaterThan(2);
    expect(fetch).toHaveBeenCalledWith(config.file.url, { mode: 'cors', credentials: 'omit' });
    expect(new Uint8Array(await models.load(style.file))).toEqual(style.data);
    expect(await models.missingBytes([config.file, style.file])).toBe(0);
  });

  it('does not download again what is already kept', async () => {
    const fetch = vi.fn(() => Promise.resolve(streamed(config.data)));
    const { store: models } = store(fetch);
    await models.ensure([config.file]);
    await models.ensure([config.file]);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(await models.isCached(config.file)).toBe(true);
  });

  it('never keeps a file whose SHA-256 does not match', async () => {
    const { store: models } = store(() =>
      Promise.resolve(streamed(new TextEncoder().encode('{"ae":2}'))),
    );
    await expect(models.ensure([config.file])).rejects.toBeInstanceOf(ModelIntegrityError);
    expect(await models.isCached(config.file)).toBe(false);
  });

  it('rejects a file shorter or longer than expected', async () => {
    const shorter = store(() => Promise.resolve(streamed(config.data.slice(1))));
    await expect(shorter.store.ensure([config.file])).rejects.toBeInstanceOf(ModelIntegrityError);
    const longer = store(() => Promise.resolve(streamed(new Uint8Array([...config.data, 1, 2]))));
    await expect(longer.store.ensure([config.file])).rejects.toBeInstanceOf(ModelIntegrityError);
  });

  it('reports a failed download apart from a damaged file', async () => {
    const offline = store(() => Promise.reject(new TypeError('Failed to fetch')));
    await expect(offline.store.ensure([config.file])).rejects.toBeInstanceOf(ModelDownloadError);
    const notFound = store(() => Promise.resolve(new Response('no', { status: 404 })));
    await expect(notFound.store.ensure([config.file])).rejects.toBeInstanceOf(ModelDownloadError);
    const empty = store(() => Promise.resolve(new Response(null, { status: 200 })));
    await expect(empty.store.ensure([config.file])).rejects.toBeInstanceOf(ModelDownloadError);
    const cut = store(() =>
      Promise.resolve(
        new Response(
          new ReadableStream({
            pull(controller) {
              controller.error(new TypeError('network error'));
            },
          }),
        ),
      ),
    );
    await expect(cut.store.ensure([config.file])).rejects.toBeInstanceOf(ModelDownloadError);
  });

  it('fails to load a file that is not kept, and forgets every voice', async () => {
    const { store: models, caches } = store(() => Promise.resolve(streamed(config.data)));
    await expect(models.load(config.file)).rejects.toThrow('no está guardado');
    await models.ensure([config.file]);
    await models.clear();
    expect(caches.buckets.has(MODEL_CACHE)).toBe(false);
  });

  it('uses the browser by default', async () => {
    const browserCaches = fakeCaches();
    vi.stubGlobal('caches', browserCaches.storage);
    vi.stubGlobal('fetch', () => Promise.resolve(streamed(config.data)));
    try {
      const models = new ModelStore();
      await models.ensure([config.file]);
      expect(await models.isCached(config.file)).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
