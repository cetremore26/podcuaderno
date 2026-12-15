import { formatDuration } from '../bench/metrics';
import { speakNotebook } from '../bench/notebookSpeech';
import type { Row } from '../bench/resultsTable';
import { summarizeUserAgent } from '../bench/userAgent';
import { runVoiceBenchmark, type VoiceBenchmarkResult } from '../bench/voiceBenchmark';
import { audiobookSubset, corpus, CORPUS_NAME } from '../corpus/corpus';
import { characterCount, firstConcepts } from '../corpus/notebook';
import { encodeWav } from '../audio/wav';
import {
  automaticThreads,
  downloadBytes,
  VOICES,
  voiceById,
  type VoiceDefinition,
} from '../engines/registry';
import { ensureCached, forget, isCached } from '../models/modelCache';
import { h } from '../ui/dom';
import { deviceName, today } from '../ui/device';
import { journal, results } from '../ui/state';
import { keepScreenOn } from '../ui/wakeLock';
import { runAllSteps } from './home';

const DOWNLOADS_KEY = 'spike-audio.downloads';

interface DownloadInfo {
  readonly mb: number;
  readonly seconds: number;
}

function downloads(): Record<string, DownloadInfo> {
  try {
    return JSON.parse(localStorage.getItem(DOWNLOADS_KEY) ?? '{}') as Record<string, DownloadInfo>;
  } catch {
    return {};
  }
}

function round(value: number, digits = 2): number {
  return Number(value.toFixed(digits));
}

/** Downloads every file of a voice that is not cached yet, and remembers how long it took. */
export async function downloadVoice(
  voice: VoiceDefinition,
  onProgress: (loaded: number, total: number) => void = () => {},
): Promise<void> {
  await navigator.storage?.persist?.().catch(() => false);
  const total = downloadBytes(voice);
  let before = 0;
  let bytes = 0;
  let seconds = 0;
  for (const file of voice.files) {
    const report = await ensureCached(file, (loaded) => onProgress(before + loaded, total));
    before += file.bytes;
    if (!report.fromCache) {
      bytes += report.bytes;
      seconds += report.seconds;
    }
  }
  if (bytes > 0) {
    localStorage.setItem(
      DOWNLOADS_KEY,
      JSON.stringify({
        ...downloads(),
        [voice.id]: { mb: round(bytes / 1_048_576, 1), seconds: round(seconds, 1) },
      }),
    );
  }
}

export function voiceResultRow(voice: VoiceDefinition, result: VoiceBenchmarkResult): Row {
  const download = downloads()[voice.id];
  return {
    dispositivo: deviceName() || 'sin nombre',
    navegador: summarizeUserAgent(navigator.userAgent),
    fecha: today(),
    voz: voice.id,
    revisión: voice.revision.slice(0, 7),
    aislado: crossOriginIsolated,
    hilos: result.engine.threads,
    EP: result.engine.executionProvider,
    descarga_MB: download?.mb,
    descarga_s: download?.seconds,
    init_s: round(result.engine.initSeconds),
    primer_audio_s: round(result.firstAudioSeconds),
    síntesis_total_s: round(result.metrics.synthesisSeconds, 1),
    audio_min: round(result.metrics.audioMinutes),
    RTF: round(result.metrics.rtf, 3),
    car_por_s: round(result.metrics.charactersPerSecond, 1),
    min_para_20000: round(result.metrics.minutesFor20000),
    concepto_más_lento_s: round(result.slowestConceptSeconds),
    memoria_pico_MB: result.memoryMB,
    terminó: result.finished,
  };
}

/** Measures one voice over the 20 000-character corpus and stores the row. */
export async function measureVoice(
  voice: VoiceDefinition,
  threads: number,
  signal: AbortSignal,
  onProgress: (text: string, fraction: number) => void,
): Promise<Row> {
  await downloadVoice(voice, (loaded, total) =>
    onProgress(
      `Descargando ${(loaded / 1_048_576).toFixed(0)} de ${(total / 1_048_576).toFixed(0)} MB`,
      loaded / total,
    ),
  );
  const release = await keepScreenOn();
  try {
    const result = await runVoiceBenchmark({
      engine: voice.create(threads),
      notebook: corpus,
      signal,
      journal,
      label: `Voz ${voice.id} (${threads} hilo${threads === 1 ? '' : 's'})`,
      onProgress: (progress) =>
        onProgress(
          `${progress.done} de ${progress.total}: ${progress.current}. Transcurrido ${formatDuration(progress.elapsedSeconds)}; faltan unos ${formatDuration(progress.remainingSeconds)}.`,
          progress.done / progress.total,
        ),
    });
    const row = voiceResultRow(voice, result);
    results.add('voz', row);
    return row;
  } finally {
    release();
  }
}

runAllSteps.push(
  {
    label: 'Voz ald (México), hilos automáticos',
    run: async (log) =>
      void (await measureVoice(
        voiceById('es_MX-ald-medium'),
        automaticThreads(),
        new AbortController().signal,
        log,
      )),
  },
  {
    label: 'Voz davefx (España), hilos automáticos',
    run: async (log) =>
      void (await measureVoice(
        voiceById('es_ES-davefx-medium'),
        automaticThreads(),
        new AbortController().signal,
        log,
      )),
  },
);

export function renderVoice(main: HTMLElement): void {
  const auto = automaticThreads();
  const threads = h(
    'select',
    { id: 'threads' },
    h('option', { value: '1' }, '1 hilo'),
    h('option', { value: String(auto), selected: true }, `Automático (${auto})`),
  );
  const progress = h('progress', { max: 1, value: 0, hidden: true });
  const status = h('p', { role: 'status', 'aria-live': 'polite' });
  const player = h('audio', { controls: true, hidden: true });
  let controller: AbortController | null = null;
  const cancel = h(
    'button',
    { type: 'button', hidden: true, onclick: () => controller?.abort() },
    'Cancelar',
  );
  const buttons: HTMLButtonElement[] = [];

  const busy = (on: boolean) => {
    for (const button of buttons) button.disabled = on;
    cancel.hidden = !on;
    progress.hidden = !on;
  };
  const show = (text: string, fraction: number) => {
    status.textContent = text;
    progress.value = fraction;
  };
  const guard = async (task: () => Promise<void>) => {
    controller = new AbortController();
    busy(true);
    try {
      await task();
    } catch (error) {
      status.textContent = `Error: ${String(error)}`;
    } finally {
      busy(false);
      controller = null;
    }
  };

  const cards = VOICES.map((voice) => {
    const state = h('span', {}, '…');
    const refresh = async () => {
      const cached = (await Promise.all(voice.files.map(isCached))).every(Boolean);
      state.textContent = cached ? 'descargada' : 'sin descargar';
    };
    void refresh();
    const make = (label: string, task: () => Promise<void>, primary = false) => {
      const button = h(
        'button',
        { type: 'button', class: primary ? 'primary' : undefined, onclick: () => guard(task) },
        label,
      );
      buttons.push(button);
      return button;
    };
    return h(
      'section',
      { class: 'card' },
      h('h2', {}, voice.label),
      h(
        'p',
        { class: 'note' },
        `${voice.engineName} · ${(downloadBytes(voice) / 1_048_576).toFixed(0)} MB · revisión ${voice.revision.slice(0, 7)} · `,
        state,
      ),
      h('p', { class: 'note' }, `Licencia: ${voice.license}.`),
      voice.attribution ? h('p', { class: 'note' }, voice.attribution) : '',
      h(
        'div',
        { class: 'actions' },
        make('Descargar', async () => {
          await downloadVoice(voice, (loaded, total) =>
            show(
              `Descargando ${(loaded / 1_048_576).toFixed(1)} de ${(total / 1_048_576).toFixed(1)} MB…`,
              loaded / total,
            ),
          );
          status.textContent = `${voice.label}: descargada y verificada (SHA-256).`;
          await refresh();
        }),
        make('Escuchar una muestra', async () => {
          await downloadVoice(voice, (loaded, total) => show('Descargando…', loaded / total));
          await refresh();
          show('Preparando la voz…', 0.1);
          const engine = voice.create(Number(threads.value));
          try {
            const report = await engine.init();
            show('Leyendo el primer concepto…', 0.5);
            const parts: Float32Array[] = [];
            let rate = 22_050;
            let work = 0;
            for await (const segment of speakNotebook(engine, firstConcepts(corpus, 1))) {
              parts.push(segment.clip.samples);
              rate = segment.clip.sampleRate;
              work += segment.workSeconds;
            }
            const samples = parts.reduce((sum, part) => sum + part.length, 0);
            const joined = new Float32Array(samples);
            parts.reduce((offset, part) => (joined.set(part, offset), offset + part.length), 0);
            if (player.src) URL.revokeObjectURL(player.src);
            player.src = URL.createObjectURL(
              new Blob([encodeWav(joined, rate)], { type: 'audio/wav' }),
            );
            player.hidden = false;
            status.textContent = `Muestra lista: ${(samples / rate).toFixed(1)} s de audio en ${work.toFixed(1)} s (inicio ${report.initSeconds.toFixed(1)} s, ${report.threads} hilo(s)).`;
          } finally {
            engine.dispose();
          }
        }),
        make(
          'Medir 20 000 caracteres',
          async () => {
            const row = await measureVoice(voice, Number(threads.value), controller!.signal, show);
            status.textContent = `${voice.label}: ${row.min_para_20000} min para 20 000 caracteres (RTF ${row.RTF}, ${row.terminó}). Fila guardada en «Resultados».`;
          },
          true,
        ),
        make('Borrar de la caché', async () => {
          await Promise.all(voice.files.map(forget));
          await refresh();
          status.textContent = `${voice.label}: borrada del dispositivo.`;
        }),
      ),
    );
  });

  main.append(
    h('h1', {}, 'Voz'),
    h(
      'p',
      {},
      `Cada medición lee el cuaderno «${CORPUS_NAME}» (${characterCount(corpus).toLocaleString('es-CO')} caracteres, ${corpus.topics.length} temas). Antes de medir en el celular: cargador conectado, modo de bajo consumo apagado, las demás pestañas cerradas y sin tocar la pantalla. La página intenta mantenerla encendida.`,
    ),
    h('label', { for: 'threads' }, 'Hilos de WebAssembly'),
    threads,
    progress,
    status,
    h('div', { class: 'actions' }, cancel),
    player,
    ...cards,
    h(
      'p',
      { class: 'note' },
      `El audiolibro de HU-15 usa los ${characterCount(audiobookSubset).toLocaleString('es-CO')} caracteres de los 10 primeros conceptos.`,
    ),
  );
}
