// Tells the page whether this browser can open a synchronous access handle in OPFS (workers only).
interface SyncAccessHandle {
  write(data: Uint8Array, options: { at: number }): number;
  getSize(): number;
  close(): void;
}

async function probe(): Promise<boolean> {
  const root = await navigator.storage.getDirectory();
  const name = 'probe-sync.tmp';
  const handle = (await root.getFileHandle(name, { create: true })) as FileSystemFileHandle & {
    createSyncAccessHandle(): Promise<SyncAccessHandle>;
  };
  const access = await handle.createSyncAccessHandle();
  access.write(new Uint8Array([1, 2, 3]), { at: 0 });
  const size = access.getSize();
  access.close();
  await root.removeEntry(name);
  return size === 3;
}

probe().then(
  (ok) => postMessage(ok),
  () => postMessage(false),
);
