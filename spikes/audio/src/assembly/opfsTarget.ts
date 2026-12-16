/** Files of the spike in the origin private file system (plan §1.1: nothing large stays in JS memory). */
export const OUTPUT_DIRECTORY = 'spike-audio';

export async function outputDirectory(): Promise<FileSystemDirectoryHandle> {
  const root = await navigator.storage.getDirectory();
  return root.getDirectoryHandle(OUTPUT_DIRECTORY, { create: true });
}

/** A new, empty file and a writable stream on it (Safari 26+ and Chromium have `createWritable`). */
export async function createOutputFile(name: string): Promise<{
  handle: FileSystemFileHandle;
  writable: FileSystemWritableFileStream;
}> {
  const directory = await outputDirectory();
  await directory.removeEntry(name).catch(() => undefined);
  const handle = await directory.getFileHandle(name, { create: true });
  if (typeof handle.createWritable !== 'function') {
    throw new Error('Este navegador no permite escribir archivos en OPFS (createWritable).');
  }
  return { handle, writable: await handle.createWritable() };
}

export async function listOutputFiles(): Promise<File[]> {
  const directory = await outputDirectory();
  const files: File[] = [];
  for await (const handle of (
    directory as unknown as { values(): AsyncIterable<FileSystemHandle> }
  ).values()) {
    if (handle.kind === 'file') files.push(await (handle as FileSystemFileHandle).getFile());
  }
  return files.sort((a, b) => a.name.localeCompare(b.name));
}

export async function outputFile(name: string): Promise<File> {
  const directory = await outputDirectory();
  return (await directory.getFileHandle(name)).getFile();
}

export async function removeOutputFiles(): Promise<void> {
  const root = await navigator.storage.getDirectory();
  await root.removeEntry(OUTPUT_DIRECTORY, { recursive: true }).catch(() => undefined);
}

export async function storageUsageMB(): Promise<number | null> {
  const estimate = await navigator.storage?.estimate?.().catch(() => null);
  return estimate?.usage !== undefined ? Math.round(estimate.usage / 1_048_576) : null;
}
