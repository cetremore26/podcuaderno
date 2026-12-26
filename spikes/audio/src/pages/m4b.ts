import { assemblyRow, peakMemory, type AssemblyOutcome } from '../bench/assemblyRow';
import { MemorySampler } from '../bench/memory';
import { formatDuration } from '../bench/metrics';
import type { AssemblyRequest, AssemblyResponse } from '../assembly/assembly.worker';
import { saveOrShare } from '../assembly/delivery';
import { mp3RowId } from '../assembly/mp3Topics';
import { listOutputFiles, removeOutputFiles, storageUsageMB } from '../assembly/opfsTarget';
import { VOICES } from '../engines/registry';
import { h } from '../ui/dom';
import { journal, results } from '../ui/state';
import { keepScreenOn } from '../ui/wakeLock';
import { runAllSteps } from './home';
import { runMp3Diagnosis, runMp3Test } from './mp3Test';
import { audiobookChapterCount, buildRealAudiobook } from './realAudiobook';

export const MEMORY_TEST_MINUTES = [15, 30, 60, 90] as const;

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
          else if (message.type === 'error') resolve(new Error(message.message));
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
runAllSteps.push({
  label: 'MP3 por tema (60 min)',
  run: async (log) => void (await runMp3Test(60, 10, log)),
});
runAllSteps.push({
  label: 'M4B de 10 conceptos con la voz ald',
  run: async (log) =>
    void (await buildRealAudiobook(
      'es_MX-ald-medium',
      { bitrate: 64_000, forceWasm: false },
      (text) => log(text),
    )),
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
  const voiceSelect = h(
    'select',
    { id: 'audiobook-voice' },
    ...VOICES.map((voice, index) =>
      h('option', { value: voice.id, selected: index === 0 }, voice.label),
    ),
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
                      const mp3 = file.name.endsWith('.mp3');
                      const downloadName = file.name.replace(/\.m4a$/, '.m4b');
                      const how = await saveOrShare(
                        file.name,
                        downloadName,
                        mp3 ? 'audio/mpeg' : 'audio/mp4',
                      ).catch((error) => `falló: ${String(error)}`);
                      results.update('m4b', 'id', mp3 ? mp3RowId(file.name) : file.name, {
                        guardado: how,
                      });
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
  const diagnosis = h('pre', { class: 'diagnosis', 'aria-live': 'polite' });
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
    h('h2', {}, 'Audiolibro de 10 conceptos (voz real)'),
    h(
      'p',
      { class: 'note' },
      `Lee los 10 primeros conceptos del corpus (${audiobookChapterCount()} capítulos: los temas y los conceptos) con la voz elegida, con portada y metadatos, y deja tres archivos: capítulos QuickTime + Nero, solo QuickTime y solo Nero. La voz tiene que estar descargada en «Voz». Tarda de 1 a 5 minutos.`,
    ),
    h('label', { for: 'audiobook-voice' }, 'Voz'),
    voiceSelect,
    h(
      'div',
      { class: 'actions' },
      button('Armar el M4B de 10 conceptos', async () => {
        const outcome = await buildRealAudiobook(voiceSelect.value, options(), show);
        status.textContent = `Listo: ${outcome.files.map((file) => `${file.name} (${(file.bytes / 1_048_576).toFixed(1)} MB)`).join(', ')} en ${outcome.rows[0].total_s} s. Ahora «Guardar o compartir» cada uno.`;
      }),
    ),
    h('h2', {}, 'MP3 por tema (contingencia)'),
    h(
      'p',
      { class: 'note' },
      'Si el M4B no funciona en el iPhone: 60 min de habla sintética en 10 archivos MP3 (uno por tema, 64 kbps mono, con título, número de pista y álbum).',
    ),
    h(
      'div',
      { class: 'actions' },
      button('MP3 por tema (60 min)', async () => {
        const outcome = await runMp3Test(60, 10, show);
        status.textContent = `MP3 60 min: ${outcome.row.terminó}, ${outcome.row.archivo_MB} MB en ${outcome.row.total_s} s.`;
      }),
      button('Diagnóstico MP3', async () => {
        diagnosis.textContent = 'Diagnóstico MP3: probando…';
        diagnosis.textContent = `Diagnóstico MP3\n${(await runMp3Diagnosis()).join('\n')}`;
        status.textContent = 'Diagnóstico MP3 listo (abajo).';
      }),
    ),
    diagnosis,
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
