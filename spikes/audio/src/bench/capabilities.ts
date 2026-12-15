import { summarizeUserAgent } from './userAgent';

/** One line of the capabilities report: a label in Spanish and a short value ("Sí", "No" or a value). */
export interface CapabilityRow {
  readonly key: string;
  readonly label: string;
  readonly value: string;
}

/** The pieces of the browser the report looks at; tests pass doubles. */
export interface CapabilityEnv {
  readonly isSecureContext: boolean;
  readonly crossOriginIsolated: boolean;
  readonly navigator: Partial<Navigator> & { deviceMemory?: number };
  readonly WebAssembly?: { validate(bytes: BufferSource): boolean };
  readonly SharedArrayBuffer?: unknown;
  readonly AudioEncoder?: {
    isConfigSupported(config: AudioEncoderConfig): Promise<{ supported?: boolean }>;
  };
  readonly AudioContext?: new () => { sampleRate: number; close(): Promise<void> };
  readonly OfflineAudioContext?: unknown;
  /** Runs in a worker: can it open a synchronous access handle in OPFS? */
  readonly probeSyncAccessHandle?: () => Promise<boolean>;
}

const yes = (value: boolean): string => (value ? 'Sí' : 'No');

/** A module with one SIMD instruction (from wasm-feature-detect). */
const SIMD_PROBE = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15,
  253, 98, 11,
]);
/** A module with a shared memory and an atomic instruction (from wasm-feature-detect). */
const THREADS_PROBE = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0, 1, 4, 1, 96, 0, 0, 3, 2, 1, 0, 5, 4, 1, 3, 1, 1, 10, 11, 1, 9, 0, 65,
  0, 254, 16, 2, 0, 26, 11,
]);

export const AAC_RATES = [22_050, 44_100, 48_000] as const;
export const AAC_BITRATES = [48_000, 64_000, 96_000] as const;

async function safely<T>(probe: () => Promise<T> | T, fallback: T): Promise<T> {
  try {
    return await probe();
  } catch {
    return fallback;
  }
}

export async function detectCapabilities(env: CapabilityEnv): Promise<CapabilityRow[]> {
  const nav = env.navigator;
  const rows: CapabilityRow[] = [];
  const add = (key: string, label: string, value: string) => rows.push({ key, label, value });

  add('browser', 'Navegador', summarizeUserAgent(nav.userAgent ?? ''));
  add('secure', 'Contexto seguro (HTTPS)', yes(env.isSecureContext));
  add('isolated', 'Aislamiento entre orígenes (crossOriginIsolated)', yes(env.crossOriginIsolated));
  add('cores', 'Núcleos lógicos', String(nav.hardwareConcurrency ?? 'n/d'));
  add('memory', 'Memoria del dispositivo (GB, aprox.)', String(nav.deviceMemory ?? 'n/d'));

  const wasm = env.WebAssembly;
  add(
    'wasmSimd',
    'WebAssembly SIMD',
    yes(!!wasm && (await safely(() => wasm.validate(SIMD_PROBE), false))),
  );
  const threads =
    !!wasm &&
    env.SharedArrayBuffer !== undefined &&
    env.crossOriginIsolated &&
    (await safely(() => wasm.validate(THREADS_PROBE), false));
  add('wasmThreads', 'Hilos de WebAssembly (SharedArrayBuffer)', yes(threads));

  const gpu = (nav as { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
  const adapter = gpu ? await safely(() => gpu.requestAdapter(), null) : null;
  add('webgpu', 'WebGPU', yes(!!adapter));

  const encoder = env.AudioEncoder;
  for (const sampleRate of AAC_RATES) {
    for (const bitrate of AAC_BITRATES) {
      const supported = encoder
        ? await safely(
            async () =>
              !!(
                await encoder.isConfigSupported({
                  codec: 'mp4a.40.2',
                  sampleRate,
                  numberOfChannels: 1,
                  bitrate,
                })
              ).supported,
            false,
          )
        : false;
      add(
        `aac-${sampleRate}-${bitrate / 1000}`,
        `AAC WebCodecs ${sampleRate} Hz mono ${bitrate / 1000} kbps`,
        yes(supported),
      );
    }
  }

  const storage = nav.storage;
  const root = storage?.getDirectory ? await safely(() => storage.getDirectory(), null) : null;
  add('opfs', 'OPFS (sistema de archivos privado)', yes(!!root));
  const writable = root ? await safely(() => probeWritable(root), false) : false;
  add('opfsWritable', 'OPFS createWritable', yes(writable));
  const sync = env.probeSyncAccessHandle ? await safely(env.probeSyncAccessHandle, false) : false;
  add('opfsSync', 'OPFS createSyncAccessHandle (en un Worker)', yes(sync));
  const estimate = storage?.estimate ? await safely(() => storage.estimate(), null) : null;
  add('quota', 'Cuota de almacenamiento (MB)', estimate?.quota ? mb(estimate.quota) : 'n/d');
  add(
    'usage',
    'Almacenamiento usado (MB)',
    estimate?.usage !== undefined ? mb(estimate.usage) : 'n/d',
  );
  const persisted = storage?.persisted ? await safely(() => storage.persisted(), false) : false;
  add('persisted', 'Almacenamiento persistente concedido', yes(persisted));

  const file = new File([new Uint8Array(8)], 'prueba.m4b', { type: 'audio/mp4' });
  const share = nav.canShare ? await safely(() => nav.canShare!({ files: [file] }), false) : false;
  add('shareFiles', 'Compartir archivos (Web Share)', yes(share));
  add('wakeLock', 'Mantener la pantalla encendida (Wake Lock)', yes(!!nav.wakeLock));

  const rate = env.AudioContext ? await safely(() => audioContextRate(env.AudioContext!), 0) : 0;
  add('audioRate', 'Frecuencia de AudioContext (Hz)', rate ? String(rate) : 'n/d');
  add('offlineAudio', 'OfflineAudioContext', yes(env.OfflineAudioContext !== undefined));
  return rows;
}

function mb(bytes: number): string {
  return (bytes / 1_048_576).toFixed(0);
}

async function probeWritable(root: FileSystemDirectoryHandle): Promise<boolean> {
  const name = 'probe-writable.tmp';
  const handle = await root.getFileHandle(name, { create: true });
  if (typeof handle.createWritable !== 'function') return false;
  const stream = await handle.createWritable();
  await stream.write(new Uint8Array([1, 2, 3]));
  await stream.close();
  const size = (await handle.getFile()).size;
  await root.removeEntry(name);
  return size === 3;
}

async function audioContextRate(Context: new () => { sampleRate: number; close(): Promise<void> }) {
  const context = new Context();
  const rate = context.sampleRate;
  await context.close();
  return rate;
}

/** The report of this browser, with the OPFS synchronous handle probed in a worker. */
export function detectBrowserCapabilities(): Promise<CapabilityRow[]> {
  return detectCapabilities({
    isSecureContext: globalThis.isSecureContext,
    crossOriginIsolated: globalThis.crossOriginIsolated,
    navigator,
    WebAssembly: globalThis.WebAssembly,
    SharedArrayBuffer: globalThis.SharedArrayBuffer,
    AudioEncoder: globalThis.AudioEncoder,
    AudioContext: globalThis.AudioContext,
    OfflineAudioContext: globalThis.OfflineAudioContext,
    probeSyncAccessHandle: probeSyncAccessHandleInWorker,
  });
}

function probeSyncAccessHandleInWorker(): Promise<boolean> {
  return new Promise((resolve) => {
    const worker = new Worker(new URL('./opfsProbe.worker.ts', import.meta.url), {
      type: 'module',
    });
    const done = (value: boolean) => {
      worker.terminate();
      resolve(value);
    };
    worker.onmessage = (event: MessageEvent<boolean>) => done(event.data === true);
    worker.onerror = () => done(false);
    setTimeout(() => done(false), 5000);
  });
}
