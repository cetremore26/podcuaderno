import type { AssemblyRequest, AssemblyResponse } from '../assembly/assembly.worker';
import { storageUsageMB } from '../assembly/opfsTarget';
import { assemblyRow, peakMemory, type AssemblyOutcome } from '../bench/assemblyRow';
import { MemorySampler } from '../bench/memory';
import { formatDuration } from '../bench/metrics';
import { journal, results } from '../ui/state';
import { keepScreenOn } from '../ui/wakeLock';

export const MP3_BITRATE = 64_000;

/**
 * The MP3 path of R-08: `minutes` of synthetic speech split into one MP3 per topic (64 kbps mono,
 * ID3 with title, track number and album), encoded in the assembly worker and written to OPFS.
 */
export async function runMp3Test(
  minutes: number,
  topics: number,
  onProgress: (text: string, fraction: number) => void,
): Promise<AssemblyOutcome & { files: number }> {
  const prefix = `mp3-${minutes}`;
  const usageBefore = await storageUsageMB();
  const memory = new MemorySampler();
  memory.start();
  const release = await keepScreenOn();
  journal.start(`MP3 por tema ${minutes} min`, topics);
  const started = performance.now();
  const worker = new Worker(new URL('../assembly/assembly.worker.ts', import.meta.url), {
    type: 'module',
  });
  try {
    const done = await new Promise<Extract<AssemblyResponse, { type: 'mp3-done' }> | Error>(
      (resolve) => {
        worker.onmessage = (event: MessageEvent<AssemblyResponse>) => {
          const message = event.data;
          if (message.type === 'progress') {
            journal.step(message.done, message.title);
            const elapsed = (performance.now() - started) / 1000;
            onProgress(
              `MP3 ${minutes} min: tema ${message.done} de ${message.total} (${formatDuration(elapsed)}).`,
              message.done / message.total,
            );
          } else if (message.type === 'mp3-done') resolve(message);
          else if (message.type === 'error') resolve(new Error(message.message));
        };
        worker.onerror = (event) =>
          resolve(new Error(event.message || 'El worker de armado falló'));
        const request: AssemblyRequest = {
          type: 'mp3',
          prefix,
          minutes,
          topics,
          bitrate: MP3_BITRATE,
        };
        worker.postMessage(request);
      },
    );
    const totalSeconds = (performance.now() - started) / 1000;
    const failed = done instanceof Error;
    const row = assemblyRow({
      test: `mp3-por-tema-${minutes}`,
      name: prefix,
      stats: failed
        ? null
        : {
            codec: `mp3 (LAME, WebAssembly) 22050 Hz ${MP3_BITRATE / 1000} kbps`,
            generateSeconds: 0,
            encodeSeconds: done.encodeSeconds,
            muxSeconds: 0,
            audioSeconds: done.audioSeconds,
            chapters: [],
          },
      bytes: failed ? 0 : done.files.reduce((sum, file) => sum + file.bytes, 0),
      totalSeconds,
      chapterCount: failed ? 0 : done.files.length,
      usageBefore,
      usageAfter: await storageUsageMB(),
      memoryMB: peakMemory(memory),
      finished: failed ? `error: ${done.message}` : `sí (${done.files.length} archivos)`,
    });
    results.add('m4b', row);
    return { row, name: prefix, files: failed ? 0 : done.files.length };
  } finally {
    worker.terminate();
    journal.finish();
    release();
  }
}

/** CSP violations seen by the page since it loaded (the worker reports its own). */
const pageViolations: string[] = [];
if (typeof window !== 'undefined') {
  window.addEventListener('securitypolicyviolation', (event) => {
    pageViolations.push(
      `CSP en la página: ${event.violatedDirective} bloqueó ${event.blockedURI || '(en línea)'}`,
    );
  });
}

/** Asks a fresh assembly worker to register LAME and encode two seconds in memory. */
export async function runMp3Diagnosis(): Promise<string[]> {
  const worker = new Worker(new URL('../assembly/assembly.worker.ts', import.meta.url), {
    type: 'module',
  });
  try {
    const lines = await new Promise<string[]>((resolve) => {
      worker.onmessage = (event: MessageEvent<AssemblyResponse>) => {
        const message = event.data;
        if (message.type === 'mp3-diagnosis') resolve(message.lines);
        else if (message.type === 'error') resolve([`Error del worker: ${message.message}`]);
      };
      worker.onerror = (event) =>
        resolve([`El worker de armado falló: ${event.message || '(sin mensaje)'}`]);
      const request: AssemblyRequest = { type: 'mp3-diagnose', bitrate: MP3_BITRATE };
      worker.postMessage(request);
    });
    return [...lines, ...pageViolations];
  } finally {
    worker.terminate();
  }
}
