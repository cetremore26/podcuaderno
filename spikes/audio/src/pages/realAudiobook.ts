import type { AssemblyRequest, AssemblyResponse, VariantFile } from '../assembly/assembly.worker';
import type { ChapterVariant } from '../assembly/m4bChapters';
import { storageUsageMB } from '../assembly/opfsTarget';
import { MemorySampler } from '../bench/memory';
import { formatDuration } from '../bench/metrics';
import { speakNotebook } from '../bench/notebookSpeech';
import { assemblyRow, peakMemory, round } from '../bench/assemblyRow';
import type { Row } from '../bench/resultsTable';
import { audiobookSubset } from '../corpus/corpus';
import { automaticThreads, voiceById } from '../engines/registry';
import { isCached } from '../models/modelCache';
import { journal, results } from '../ui/state';
import { keepScreenOn } from '../ui/wakeLock';

/** The three chapter variants of plan §4.2, branch 5 (checkpoint D). */
export const CHAPTER_VARIANTS: readonly ChapterVariant[] = ['quicktime+nero', 'quicktime', 'nero'];

export const AUDIOBOOK_TITLE = 'Cuaderno de prueba: 10 conceptos';

/** Chapters of the 10-concept audiobook: one per topic announcement and one per concept. */
export function audiobookChapterCount(): number {
  return audiobookSubset.topics.reduce((sum, topic) => sum + 1 + topic.concepts.length, 0);
}

export interface RealAudiobookOutcome {
  readonly rows: Row[];
  readonly files: VariantFile[];
  /** Where each chapter starts (seconds), to compare with `ffprobe -show_chapters`. */
  readonly starts: { title: string; start: number }[];
}

/**
 * Reads the first 10 concepts with a real voice (in its workers) and streams each chapter's PCM to
 * the assembly worker, which writes one M4B per chapter variant. Only one chapter of PCM is alive.
 */
export async function buildRealAudiobook(
  voiceId: string,
  options: { bitrate: number; forceWasm: boolean },
  onProgress: (text: string, fraction: number) => void,
): Promise<RealAudiobookOutcome> {
  const voice = voiceById(voiceId);
  for (const file of voice.files) {
    if (!(await isCached(file))) throw new Error('Primero descarga la voz en la pantalla «Voz».');
  }
  const total = audiobookChapterCount();
  const base = `voz10-${voice.id}`;
  const usageBefore = await storageUsageMB();
  const memory = new MemorySampler();
  memory.start();
  const release = await keepScreenOn();
  journal.start(`M4B de 10 conceptos (${voice.label})`, total);
  const started = performance.now();
  const engine = voice.create(automaticThreads());
  const worker = new Worker(new URL('../assembly/assembly.worker.ts', import.meta.url), {
    type: 'module',
  });
  const post = (request: AssemblyRequest, transfer: Transferable[] = []) =>
    worker.postMessage(request, transfer);
  try {
    const finished = new Promise<Extract<AssemblyResponse, { type: 'speech-done' }>>(
      (resolve, reject) => {
        worker.onmessage = (event: MessageEvent<AssemblyResponse>) => {
          const message = event.data;
          if (message.type === 'speech-done') resolve(message);
          else if (message.type === 'error') reject(new Error(message.message));
        };
        worker.onerror = (event) => reject(new Error(event.message || 'El worker de armado falló'));
      },
    );
    // Without this, a worker error during synthesis would surface only at the end.
    finished.catch(() => undefined);
    await engine.init();
    let sent = 0;
    for await (const segment of speakNotebook(engine, audiobookSubset)) {
      if (sent === 0) {
        post({
          type: 'speech-start',
          base,
          title: AUDIOBOOK_TITLE,
          total,
          inputRate: segment.clip.sampleRate,
          ...options,
          variants: CHAPTER_VARIANTS,
        });
      }
      const samples = segment.clip.samples;
      post({ type: 'speech-chapter', title: segment.chapterTitle, samples }, [samples.buffer]);
      sent += 1;
      journal.step(sent, segment.chapterTitle);
      const elapsed = (performance.now() - started) / 1000;
      onProgress(
        `Voz y armado: capítulo ${sent} de ${total}, ${segment.chapterTitle} (${formatDuration(elapsed)}).`,
        sent / total,
      );
    }
    post({ type: 'speech-end' });
    onProgress('Cerrando el archivo y agregando los capítulos…', 1);
    const done = await finished;
    const totalSeconds = (performance.now() - started) / 1000;
    const usageAfter = await storageUsageMB();
    const memoryMB = peakMemory(memory);
    const rows = done.files.map((file) => {
      const row = assemblyRow({
        test: `voz-10-${voice.id}-${file.variant}`,
        name: file.name,
        stats: done.stats,
        bytes: file.bytes,
        totalSeconds,
        chaptersSeconds: file.chaptersSeconds,
        chapterCount: done.stats.chapters.length,
        usageBefore,
        usageAfter,
        memoryMB,
        finished: done.coverBytes > 0 ? 'sí' : 'sí (sin portada)',
      });
      results.add('m4b', row);
      return row;
    });
    return {
      rows,
      files: done.files,
      starts: done.stats.chapters.map((chapter) => ({
        title: chapter.title,
        start: round(chapter.start, 3),
      })),
    };
  } finally {
    memory.stop();
    engine.dispose();
    worker.terminate();
    journal.finish();
    release();
  }
}
