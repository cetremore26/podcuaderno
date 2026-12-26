// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { decodeWav, encodeWav } from '@/core/audio/pcm/wav';
import { MemoryDirectory, MemoryFile } from '@/test/memoryOpfs';
import { OpfsAudioStore } from './opfsAudioStore';

const location = { subject: 'user|1', notebookId: 'n1' };
const folder = 'podcuaderno/audio/user%7C1/n1';

function setup() {
  const root = new MemoryDirectory();
  return { root, store: new OpfsAudioStore(() => Promise.resolve(root)) };
}

async function writeSegment(
  store: OpfsAudioStore,
  key: string,
  samples = Float32Array.of(0.5, -0.5),
) {
  const writer = await store.create(location, key, 22_050);
  writer.write(samples);
  writer.commit();
}

describe('OpfsAudioStore', () => {
  it('writes a segment that becomes a complete WAV file named by its key', async () => {
    const { root, store } = setup();
    const writer = await store.create(location, 'k1', 22_050);
    writer.write(Float32Array.of(0.5));
    writer.write(Float32Array.of(-0.5, 0.25));
    expect(await store.keys(location)).toEqual(new Set());
    writer.commit();

    expect(await store.keys(location)).toEqual(new Set(['k1']));
    const file = root.at(`${folder}/k1.wav`) as MemoryFile;
    expect(file.open).toBe(false);
    const decoded = decodeWav(file.bytes);
    expect(decoded?.sampleRate).toBe(22_050);
    expect(decoded?.samples).toHaveLength(3);
    expect(() => writer.write(Float32Array.of(0))).toThrow('ya se cerró');
  });

  it('deletes a file cut short when it reads the folder, and ignores other entries', async () => {
    const { root, store } = setup();
    await writeSegment(store, 'complete');
    const cut = await store.create(location, 'cut', 22_050);
    cut.write(Float32Array.of(0.1, 0.2));
    // The tab closed before the commit: the writer was never closed by the store.
    (root.at(`${folder}/cut.wav`) as MemoryFile).open = false;
    const notebook = root.at(folder) as MemoryDirectory;
    notebook.children.set('notes.txt', new MemoryFile());
    notebook.children.set('nested', new MemoryDirectory());

    expect(await store.keys(location)).toEqual(new Set(['complete']));
    expect(root.at(`${folder}/cut.wav`)).toBeUndefined();
    expect(root.at(`${folder}/notes.txt`)).toBeDefined();
  });

  it('leaves alone a file a worker is still writing', async () => {
    const { root, store } = setup();
    await store.create(location, 'busy', 22_050);
    expect(await store.keys(location)).toEqual(new Set());
    expect(root.at(`${folder}/busy.wav`)).toBeDefined();
  });

  it('skips a file the browser refuses to read while a worker writes it', async () => {
    const { root, store } = setup();
    await writeSegment(store, 'k1');
    const locked = await store.create(location, 'k2', 22_050);
    const file = root.at(`${folder}/k2.wav`) as MemoryFile;
    file.getFile = () => Promise.reject(new DOMException('busy', 'NoModificationAllowedError'));
    expect(await store.keys(location)).toEqual(new Set(['k1']));
    expect(await store.size(location)).toBe(48);
    locked.commit();
  });

  it('aborts a segment, deleting what it wrote', async () => {
    const { root, store } = setup();
    const writer = await store.create(location, 'k1', 22_050);
    writer.write(Float32Array.of(0.1));
    await writer.abort();
    await writer.abort();
    expect(root.at(`${folder}/k1.wav`)).toBeUndefined();
  });

  it('reads a complete segment as a WAV blob, and nothing otherwise', async () => {
    const { store } = setup();
    expect(await store.read(location, 'k1')).toBeNull();
    await writeSegment(store, 'k1');
    const blob = await store.read(location, 'k1');
    expect(blob?.type).toBe('audio/wav');
    expect(decodeWav(new Uint8Array(await blob!.arrayBuffer()))?.samples).toHaveLength(2);
    expect(await store.read(location, 'missing')).toBeNull();
    await store.create(location, 'open', 22_050);
    expect(await store.read(location, 'open')).toBeNull();
  });

  it('keeps only the segments still in the script and adds up their size', async () => {
    const { store } = setup();
    expect(await store.size(location)).toBe(0);
    await store.retain(location, new Set());
    await writeSegment(store, 'a');
    await writeSegment(store, 'b', new Float32Array(10));
    expect(await store.size(location)).toBe(encodeWav(new Float32Array(2), 1).length + 44 + 20);
    await store.retain(location, new Set(['b']));
    expect(await store.keys(location)).toEqual(new Set(['b']));
  });

  it('deletes the audio of a notebook or of a user', async () => {
    const { root, store } = setup();
    await store.deleteNotebook(location);
    await store.deleteUser('nobody');
    await writeSegment(store, 'a');
    await store.create({ ...location, notebookId: 'n2' }, 'b', 22_050).then((writer) => {
      writer.write(Float32Array.of(0));
      writer.commit();
    });
    await store.deleteNotebook(location);
    expect(root.at(folder)).toBeUndefined();
    expect(await store.keys({ ...location, notebookId: 'n2' })).toEqual(new Set(['b']));
    await store.deleteUser(location.subject);
    expect(root.at('podcuaderno/audio/user%7C1')).toBeUndefined();
    expect(await store.keys(location)).toEqual(new Set());
  });

  it('passes on errors other than a missing entry', async () => {
    const { root, store } = setup();
    root.children.set('podcuaderno', new MemoryFile());
    await expect(store.keys(location)).rejects.toThrow('TypeMismatchError');
    const other = setup();
    await writeSegment(other.store, 'k1');
    const notebook = other.root.at(folder) as MemoryDirectory;
    notebook.children.set('k2.wav', new MemoryDirectory());
    await expect(other.store.read(location, 'k2')).rejects.toThrow('TypeMismatchError');
  });

  it('uses the private file system of the browser by default', async () => {
    const root = new MemoryDirectory();
    vi.stubGlobal('navigator', { storage: { getDirectory: () => Promise.resolve(root) } });
    try {
      await writeSegment(new OpfsAudioStore(), 'k1');
      expect(root.at(`${folder}/k1.wav`)).toBeDefined();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
