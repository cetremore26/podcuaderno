import type {
  DirectoryHandle,
  FileHandle,
  SyncAccessHandle,
} from '@/core/audio/adapters/opfs/opfsHandles';

function domError(name: string): DOMException {
  return new DOMException(name, name);
}

/** A file of the in-memory OPFS; `open` is true while a sync access handle holds it. */
export class MemoryFile implements FileHandle {
  readonly kind = 'file';
  bytes = new Uint8Array(0);
  open = false;

  getFile(): Promise<Blob> {
    return Promise.resolve(new Blob([this.bytes]));
  }

  createSyncAccessHandle(): Promise<SyncAccessHandle> {
    if (this.open) return Promise.reject(domError('NoModificationAllowedError'));
    this.open = true;
    return Promise.resolve({
      write: (buffer: Uint8Array, { at }: { at: number }) => {
        if (at + buffer.length > this.bytes.length) {
          const grown = new Uint8Array(at + buffer.length);
          grown.set(this.bytes);
          this.bytes = grown;
        }
        this.bytes.set(buffer, at);
        return buffer.length;
      },
      flush: () => {},
      close: () => {
        this.open = false;
      },
    });
  }
}

/** A folder of the in-memory OPFS, enough for the audio store and its tests. */
export class MemoryDirectory implements DirectoryHandle {
  readonly kind = 'directory';
  readonly children = new Map<string, MemoryFile | MemoryDirectory>();

  getDirectoryHandle(name: string, options: { create?: boolean } = {}): Promise<DirectoryHandle> {
    const existing = this.children.get(name);
    if (existing instanceof MemoryDirectory) return Promise.resolve(existing);
    if (existing) return Promise.reject(domError('TypeMismatchError'));
    if (!options.create) return Promise.reject(domError('NotFoundError'));
    const created = new MemoryDirectory();
    this.children.set(name, created);
    return Promise.resolve(created);
  }

  getFileHandle(name: string, options: { create?: boolean } = {}): Promise<FileHandle> {
    const existing = this.children.get(name);
    if (existing instanceof MemoryFile) return Promise.resolve(existing);
    if (existing) return Promise.reject(domError('TypeMismatchError'));
    if (!options.create) return Promise.reject(domError('NotFoundError'));
    const created = new MemoryFile();
    this.children.set(name, created);
    return Promise.resolve(created);
  }

  removeEntry(name: string, options: { recursive?: boolean } = {}): Promise<void> {
    const entry = this.children.get(name);
    if (!entry) return Promise.reject(domError('NotFoundError'));
    if (entry instanceof MemoryFile && entry.open) {
      return Promise.reject(domError('NoModificationAllowedError'));
    }
    if (entry instanceof MemoryDirectory && entry.children.size > 0 && !options.recursive) {
      return Promise.reject(domError('InvalidModificationError'));
    }
    this.children.delete(name);
    return Promise.resolve();
  }

  async *entries(): AsyncIterable<[string, FileHandle | DirectoryHandle]> {
    for (const entry of [...this.children]) yield entry;
  }

  /** The entry at a path such as `podcuaderno/audio/u/n`, or undefined. */
  at(path: string): MemoryFile | MemoryDirectory | undefined {
    return path
      .split('/')
      .reduce<MemoryFile | MemoryDirectory | undefined>(
        (current, part) =>
          current instanceof MemoryDirectory ? current.children.get(part) : undefined,
        this,
      );
  }
}
