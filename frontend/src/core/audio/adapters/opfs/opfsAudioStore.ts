import type { AudioLocation, AudioStore, SegmentWriter } from '@/core/audio/ports/AudioStore';
import { readWavHeader, WAV_HEADER_BYTES } from '@/core/audio/pcm/wav';
import type { SegmentKey } from '@/core/audio/script/segmentKey';
import { type DirectoryHandle, type FileHandle, opfsRoot } from './opfsHandles';
import { SyncSegmentWriter } from './segmentWriter';

const EXTENSION = '.wav';

function isNotFound(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'NotFoundError';
}

/** The file, or null while a worker holds it open (some browsers refuse to read it then). */
async function readable(handle: FileHandle): Promise<Blob | null> {
  try {
    return await handle.getFile();
  } catch {
    return null;
  }
}

async function readHeader(file: Blob): Promise<Uint8Array> {
  return new Uint8Array(await file.slice(0, WAV_HEADER_BYTES).arrayBuffer());
}

/**
 * The generated audio in the Origin Private File System:
 * `podcuaderno/audio/{subject}/{notebookId}/{key}.wav` (ADR-0021 §7). There is no manifest: the
 * name of a file is its key, and its header says whether it is complete.
 */
export class OpfsAudioStore implements AudioStore {
  private readonly root: () => Promise<DirectoryHandle>;

  constructor(root: () => Promise<DirectoryHandle> = opfsRoot) {
    this.root = root;
  }

  async keys(location: AudioLocation): Promise<Set<SegmentKey>> {
    const keys = new Set<SegmentKey>();
    const folder = await this.notebookFolder(location, false);
    if (!folder) return keys;
    for (const [name, handle] of await this.files(folder)) {
      const file = await readable(handle);
      if (file && readWavHeader(await readHeader(file), file.size)) {
        keys.add(name.slice(0, -EXTENSION.length));
      } else {
        await this.removeQuietly(folder, name);
      }
    }
    return keys;
  }

  async create(
    location: AudioLocation,
    key: SegmentKey,
    sampleRate: number,
  ): Promise<SegmentWriter> {
    const folder = (await this.notebookFolder(location, true))!;
    const name = key + EXTENSION;
    const handle = await (
      await folder.getFileHandle(name, { create: true })
    ).createSyncAccessHandle();
    return new SyncSegmentWriter(handle, sampleRate, () => this.removeQuietly(folder, name));
  }

  async read(location: AudioLocation, key: SegmentKey): Promise<Blob | null> {
    const folder = await this.notebookFolder(location, false);
    if (!folder) return null;
    try {
      const file = await (await folder.getFileHandle(key + EXTENSION)).getFile();
      return readWavHeader(await readHeader(file), file.size)
        ? new Blob([file], { type: 'audio/wav' })
        : null;
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  }

  async retain(location: AudioLocation, keep: ReadonlySet<SegmentKey>): Promise<void> {
    const folder = await this.notebookFolder(location, false);
    if (!folder) return;
    for (const [name] of await this.files(folder)) {
      if (!keep.has(name.slice(0, -EXTENSION.length))) await this.removeQuietly(folder, name);
    }
  }

  async size(location: AudioLocation): Promise<number> {
    const folder = await this.notebookFolder(location, false);
    if (!folder) return 0;
    let bytes = 0;
    for (const [, handle] of await this.files(folder)) bytes += (await readable(handle))?.size ?? 0;
    return bytes;
  }

  async deleteNotebook(location: AudioLocation): Promise<void> {
    const user = await this.userFolder(location.subject, false);
    if (user) await this.removeQuietly(user, encodeURIComponent(location.notebookId), true);
  }

  async deleteUser(subject: string): Promise<void> {
    const audio = await this.audioFolder(false);
    if (audio) await this.removeQuietly(audio, encodeURIComponent(subject), true);
  }

  private async files(folder: DirectoryHandle): Promise<[string, FileHandle][]> {
    const files: [string, FileHandle][] = [];
    for await (const [name, handle] of folder.entries()) {
      if (handle.kind === 'file' && name.endsWith(EXTENSION)) files.push([name, handle]);
    }
    return files;
  }

  private async child(
    parent: DirectoryHandle,
    name: string,
    create: boolean,
  ): Promise<DirectoryHandle | null> {
    try {
      return await parent.getDirectoryHandle(name, { create });
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  }

  private async audioFolder(create: boolean): Promise<DirectoryHandle | null> {
    const app = await this.child(await this.root(), 'podcuaderno', create);
    return app && this.child(app, 'audio', create);
  }

  private async userFolder(subject: string, create: boolean): Promise<DirectoryHandle | null> {
    const audio = await this.audioFolder(create);
    return audio && this.child(audio, encodeURIComponent(subject), create);
  }

  private async notebookFolder(
    location: AudioLocation,
    create: boolean,
  ): Promise<DirectoryHandle | null> {
    const user = await this.userFolder(location.subject, create);
    return user && this.child(user, encodeURIComponent(location.notebookId), create);
  }

  /** Deletes an entry; one that is gone or still open in a worker is left alone. */
  private async removeQuietly(
    folder: DirectoryHandle,
    name: string,
    recursive = false,
  ): Promise<void> {
    try {
      await folder.removeEntry(name, { recursive });
    } catch {
      // Already gone, or being written by the generation in progress: it is checked again later.
    }
  }
}
