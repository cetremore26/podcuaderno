/**
 * The part of the Origin Private File System that the audio store uses, typed here because the DOM
 * library of TypeScript leaves out the worker-only and async-iterable members. The tests replace it
 * with an in-memory folder.
 */
export interface SyncAccessHandle {
  write(buffer: Uint8Array, options: { at: number }): number;
  flush(): void;
  close(): void;
}

export interface FileHandle {
  readonly kind: 'file';
  getFile(): Promise<Blob>;
  /** Only in a dedicated worker. */
  createSyncAccessHandle(): Promise<SyncAccessHandle>;
}

export interface DirectoryHandle {
  readonly kind: 'directory';
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<DirectoryHandle>;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FileHandle>;
  removeEntry(name: string, options?: { recursive?: boolean }): Promise<void>;
  entries(): AsyncIterable<[string, FileHandle | DirectoryHandle]>;
}

/** The root of the origin's private file system. */
export function opfsRoot(): Promise<DirectoryHandle> {
  return navigator.storage.getDirectory() as unknown as Promise<DirectoryHandle>;
}
