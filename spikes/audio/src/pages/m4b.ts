import { MemorySampler } from '../bench/memory';
import { formatDuration } from '../bench/metrics';
import type { Row } from '../bench/resultsTable';
import { summarizeUserAgent } from '../bench/userAgent';
import type { AssemblyRequest, AssemblyResponse } from '../assembly/assembly.worker';
import { saveOrShare } from '../assembly/delivery';
import type { AssemblyStats } from '../assembly/m4bAssembler';
import { listOutputFiles, removeOutputFiles, storageUsageMB } from '../assembly/opfsTarget';
import { h } from '../ui/dom';
import { deviceName, today } from '../ui/device';
import { journal, results } from '../ui/state';
import { keepScreenOn } from '../ui/wakeLock';
import { runAllSteps } from './home';

export const MEMORY_TEST_MINUTES = [15, 30, 60, 90] as const;

function round(value: number, digits = 2): number {
  return Number(value.toFixed(digits));
}

function peakMemory(sampler: MemorySampler): number | null {
  const peak = sampler.stop();
  return peak.totalMB ?? peak.heapMB;
}

export interface AssemblyOutcome {
  readonly row: Row;
  readonly name: string;
}

/** Builds the results row of an assembly run (plan §5.3). */
export function assemblyRow(params: {
  test: string;
  name: string;
  stats: AssemblyStats | null;
  bytes: number;
  totalSeconds: number;
  chaptersSeconds?: number;
  chapterCount?: number;
  usageBefore: number | null;
  usageAfter: number | null;
  memoryMB: number | null;
  finished: string;
}): Row {
  const stats = params.stats;
  return {
    id: params.name,
    dispositivo: deviceName() || 'sin nombre',
    navegador: summarizeUserAgent(navigator.userAgent),
    fecha: today(),
    prueba: params.test,
    códec: stats?.codec,
    codificar_s: stats ? round(stats.generateSeconds + stats.encodeSeconds, 1) : null,
    muxear_s: stats ? round(stats.muxSeconds, 2) : null,
    capítulos_s: params.chaptersSeconds !== undefined ? round(params.chaptersSeconds, 2) : null,
    total_s: round(params.totalSeconds, 1),
    audio_min: stats ? round(stats.audioSeconds / 60, 1) : null,
    x_tiempo_real: stats ? round(stats.audioSeconds / params.totalSeconds, 1) : null,
    archivo_MB: params.bytes ? round(params.bytes / 1_048_576, 1) : null,
    capítulos: params.chapterCount ?? 0,
    opfs_uso_MB:
      params.usageBefore !== null && params.usageAfter !== null
        ? `${params.usageBefore} → ${params.usageAfter}`
        : null,
    heap_js_MB: params.memoryMB,
    terminó: params.finished,
    guardado: null,
  };
}

/** Runs one synthetic memory test (15 to 90 minutes) in the assembly worker. */
export async function runMemoryTest(
  minutes: number,
  options: { bitrate: number; forceWasm: boolean },
  onProgress: (text: string, fraction: number) => void,
): Promise<AssemblyOutcome> {
  const name = `memoria-${minutes}.m4a`;
  const total = (minutes * 60) / 30;
  const usageBefore = await storageUsageMB();
  const memory = new MemorySampler();
  memory.start();
  const release = await keepScreenOn();
  journal.start(`Memoria ${minutes} min`, total);
  const started = performance.now();
  const worker = new Worker(new URL('../assembly/assembly.worker.ts', import.meta.url), {
    type: 'module',
  });
  try {
    const done = await new Promise<Extract<AssemblyResponse, { type: 'done' }> | Error>(
      (resolve) => {
        worker.onmessage = (event: MessageEvent<AssemblyResponse>) => {
          const message = event.data;
          if (message.type === 'progress') {
            journal.step(message.done, message.title);
            const elapsed = (performance.now() - started) / 1000;
            onProgress(
              `Memoria ${minutes} min: capítulo ${message.done} de ${message.total} (${formatDuration(elapsed)}).`,
              message.done / message.total,
            );
          } else if (message.type === 'done') resolve(message);
          else resolve(new Error(message.message));
        };
        worker.onerror = (event) =>
          resolve(new Error(event.message || 'El worker de armado falló'));
        const request: AssemblyRequest = { type: 'memory', name, minutes, ...options };
        worker.postMessage(request);
      },
    );
    const totalSeconds = (performance.now() - started) / 1000;
    const row = assemblyRow({
      test: `memoria-${minutes}`,
      name,
      stats: done instanceof Error ? null : done.stats,
      bytes: done instanceof Error ? 0 : done.bytes,
      totalSeconds,
      chaptersSeconds: done instanceof Error ? undefined : done.chaptersSeconds,
      chapterCount: done instanceof Error ? 0 : done.stats.chapters.length,
      usageBefore,
      usageAfter: await storageUsageMB(),
      memoryMB: peakMemory(memory),
      finished: done instanceof Error ? `error: ${done.message}` : 'sí',
    });
    results.add('m4b', row);
    return { row, name };
  } finally {
    worker.terminate();
    journal.finish();
    release();
  }
}

runAllSteps.push({
  label: 'Memoria: M4B de 60 min',
  run: async (log) => void (await runMemoryTest(60, { bitrate: 64_000, forceWasm: false }, log)),
});

export function renderM4b(main: HTMLElement): void {
  const bitrate = h(
    'select',
    { id: 'bitrate' },
    h('option', { value: '64000', selected: true }, '64 kbps'),
    h('option', { value: '48000' }, '48 kbps'),
  );
  const codec = h(
    'select',
    { id: 'codec' },
    h(
      'option',
      { value: 'auto', selected: true },
      'Automático (WebCodecs si el navegador lo tiene)',
    ),
    h('option', { value: 'wasm' }, 'Forzar el codificador WebAssembly'),
  );
  const progress = h('progress', { max: 1, value: 0, hidden: true });
  const status = h('p', { role: 'status', 'aria-live': 'polite' });
  const files = h('div');
  const buttons: HTMLButtonElement[] = [];
  const options = () => ({ bitrate: Number(bitrate.value), forceWasm: codec.value === 'wasm' });

  const refreshFiles = async () => {
    const list = await listOutputFiles().catch(() => []);
    files.replaceChildren(
      list.length === 0
        ? h('p', { class: 'note' }, 'No hay archivos generados.')
        : h(
            'ul',
            {},
            ...list.map((file) =>
              h(
                'li',
                {},
                `${file.name} (${(file.size / 1_048_576).toFixed(1)} MB) `,
                h(
                  'button',
                  {
                    type: 'button',
                    onclick: async () => {
                      const downloadName = file.name.replace(/\.m4a$/, '.m4b');
                      const how = await saveOrShare(file.name, downloadName).catch(
                        (error) => `falló: ${String(error)}`,
                      );
                      results.update('m4b', 'id', file.name, { guardado: how });
                      status.textContent = `${downloadName}: ${how}.`;
                    },
                  },
                  'Guardar o compartir',
                ),
              ),
            ),
          ),
    );
  };

  const guard = async (task: () => Promise<void>) => {
    for (const button of buttons) button.disabled = true;
    progress.hidden = false;
    try {
      await task();
    } catch (error) {
      status.textContent = `Error: ${String(error)}`;
    } finally {
      for (const button of buttons) button.disabled = false;
      progress.hidden = true;
      await refreshFiles();
    }
  };
  const show = (text: string, fraction: number) => {
    status.textContent = text;
    progress.value = fraction;
  };
  const button = (label: string, task: () => Promise<void>) => {
    const element = h('button', { type: 'button', onclick: () => guard(task) }, label);
    buttons.push(element);
    return element;
  };

  main.append(
    h('h1', {}, 'M4B'),
    h(
      'p',
      {},
      'Arma el audiolibro en este dispositivo: codifica en AAC, escribe en el almacenamiento privado del navegador (OPFS) y no sube nada. Para la prueba de memoria, recarga la página antes de cada duración.',
    ),
    h('label', { for: 'codec' }, 'Codificador AAC'),
    codec,
    h('label', { for: 'bitrate' }, 'Calidad'),
    bitrate,
    h('h2', {}, 'Prueba de memoria (audio sintético)'),
    h(
      'p',
      { class: 'note' },
      'Habla sintética determinista, con un capítulo cada 30 s (QuickTime y Nero). Si la pestaña se recarga sola, la próxima vez la página lo avisa en «Inicio».',
    ),
    h(
      'div',
      { class: 'actions' },
      ...MEMORY_TEST_MINUTES.map((minutes) =>
        button(`${minutes} min`, async () => {
          const outcome = await runMemoryTest(minutes, options(), show);
          status.textContent = `Memoria ${minutes} min: ${outcome.row.terminó}, ${outcome.row.archivo_MB} MB en ${outcome.row.total_s} s (${outcome.row.códec}).`;
        }),
      ),
    ),
    progress,
    status,
    h('h2', {}, 'Archivos generados'),
    files,
    h(
      'div',
      { class: 'actions' },
      button('Borrar archivos temporales', async () => {
        await removeOutputFiles();
        status.textContent = 'Archivos temporales borrados.';
      }),
    ),
  );
  void refreshFiles();
}
