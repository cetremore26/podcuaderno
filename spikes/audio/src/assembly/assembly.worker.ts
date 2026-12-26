// Assembly worker: encodes and muxes in the background (05 §6.2, rule 4) and writes to OPFS.
import { createAacTrack } from './aacEncoder';
import {
  assembleAudiobook,
  opfsTarget,
  type AssemblyStats,
  type ChapterAudio,
} from './m4bAssembler';
import { audiobookTags, drawCover } from './audiobookMetadata';
import { addChapters, opfsFile, variantFileName, type ChapterVariant } from './m4bChapters';
import { diagnoseMp3, encodeTopicMp3, registerMp3Encoder, topicFileName } from './mp3Topics';
import { createOutputFile, outputDirectory } from './opfsTarget';
import { syntheticSpeech } from './syntheticSpeech';

export const SYNTHETIC_RATE = 22_050;
/** 60 minutes in 120 chapters (plan §4.2, branch 4). */
export const SYNTHETIC_CHAPTER_SECONDS = 30;

export type AssemblyRequest =
  | { type: 'memory'; name: string; minutes: number; bitrate: number; forceWasm: boolean }
  /** Real speech: the page sends `speech-start`, one `speech-chapter` per segment and `speech-end`. */
  | {
      type: 'speech-start';
      /** Base name; each variant is written as `<base>-<variant>.m4a`. */
      base: string;
      title: string;
      /** Number of chapters the page will send, for the progress messages. */
      total: number;
      inputRate: number;
      bitrate: number;
      forceWasm: boolean;
      variants: readonly ChapterVariant[];
    }
  | { type: 'speech-chapter'; title: string; samples: Float32Array }
  | { type: 'speech-end' }
  /** MP3 path (contingency of R-08): `minutes` of synthetic speech split into `topics` files. */
  | { type: 'mp3'; prefix: string; minutes: number; topics: number; bitrate: number }
  /** Registers LAME and encodes two seconds in memory, reporting each step (no OPFS). */
  | { type: 'mp3-diagnose'; bitrate: number };

export interface Mp3File {
  readonly name: string;
  readonly bytes: number;
  readonly audioSeconds: number;
}

export interface VariantFile {
  readonly variant: ChapterVariant;
  readonly name: string;
  readonly bytes: number;
  readonly chaptersSeconds: number;
}

export type AssemblyResponse =
  | { type: 'progress'; done: number; total: number; title: string }
  | {
      type: 'done';
      name: string;
      bytes: number;
      stats: AssemblyStats;
      /** Seconds spent adding the chapters to the finished file. */
      chaptersSeconds: number;
    }
  | {
      type: 'speech-done';
      stats: AssemblyStats;
      files: VariantFile[];
      /** Bytes of the PNG cover, or 0 when the browser could not draw it. */
      coverBytes: number;
    }
  | { type: 'mp3-done'; files: Mp3File[]; encodeSeconds: number; audioSeconds: number }
  | { type: 'mp3-diagnosis'; lines: string[] }
  | { type: 'error'; message: string };

function reply(message: AssemblyResponse) {
  (self as unknown as Worker).postMessage(message);
}

function* syntheticChapters(minutes: number): Generator<ChapterAudio> {
  const total = Math.round((minutes * 60) / SYNTHETIC_CHAPTER_SECONDS);
  for (let index = 0; index < total; index++) {
    yield {
      title: `Capítulo sintético ${index + 1}`,
      samples: () => syntheticSpeech(index, SYNTHETIC_CHAPTER_SECONDS, SYNTHETIC_RATE),
    };
  }
}

async function memoryTest(request: Extract<AssemblyRequest, { type: 'memory' }>) {
  const total = Math.round((request.minutes * 60) / SYNTHETIC_CHAPTER_SECONDS);
  const { handle, writable } = await createOutputFile(request.name);
  const track = await createAacTrack(SYNTHETIC_RATE, {
    bitrate: request.bitrate,
    forceWasm: request.forceWasm,
  });
  const stats = await assembleAudiobook({
    target: opfsTarget(writable),
    track,
    inputRate: SYNTHETIC_RATE,
    chapters: syntheticChapters(request.minutes),
    onChapter: (index, title) => reply({ type: 'progress', done: index + 1, total, title }),
  });
  const started = performance.now();
  const file = await opfsFile(handle);
  try {
    await addChapters(file, stats.chapters, { variant: 'quicktime+nero' });
  } finally {
    file.close();
  }
  const chaptersSeconds = (performance.now() - started) / 1000;
  const bytes = (await handle.getFile()).size;
  reply({ type: 'done', name: request.name, bytes, stats, chaptersSeconds });
}

/** Chapters that arrive by message, consumed one at a time by the assembler. */
class ChapterQueue implements AsyncIterable<ChapterAudio> {
  private readonly items: (ChapterAudio | null)[] = [];
  private waiting: (() => void) | null = null;

  push(item: ChapterAudio | null) {
    this.items.push(item);
    this.waiting?.();
    this.waiting = null;
  }

  async *[Symbol.asyncIterator](): AsyncIterator<ChapterAudio> {
    for (;;) {
      if (this.items.length === 0) await new Promise<void>((resolve) => (this.waiting = resolve));
      const item = this.items.shift();
      if (!item) return;
      yield item;
    }
  }
}

async function copyFile(from: FileSystemFileHandle, to: string): Promise<FileSystemFileHandle> {
  const { handle, writable } = await createOutputFile(to);
  await (await from.getFile()).stream().pipeTo(writable);
  return handle;
}

let queue: ChapterQueue | null = null;

async function speechAudiobook(request: Extract<AssemblyRequest, { type: 'speech-start' }>) {
  queue = new ChapterQueue();
  const cover = await drawCover(request.title).catch(() => undefined);
  const baseName = `${request.base}.m4a`;
  const { handle, writable } = await createOutputFile(baseName);
  const track = await createAacTrack(request.inputRate, {
    bitrate: request.bitrate,
    forceWasm: request.forceWasm,
  });
  const stats = await assembleAudiobook({
    target: opfsTarget(writable),
    track,
    inputRate: request.inputRate,
    chapters: queue,
    metadata: audiobookTags(request.title, cover),
    onChapter: (index, title) =>
      reply({ type: 'progress', done: index + 1, total: request.total, title }),
  });
  const files: VariantFile[] = [];
  for (const variant of request.variants) {
    const name = variantFileName(request.base, variant);
    const copy = await copyFile(handle, name);
    const started = performance.now();
    const file = await opfsFile(copy);
    try {
      await addChapters(file, stats.chapters, { variant, audiobook: true });
    } finally {
      file.close();
    }
    const chaptersSeconds = (performance.now() - started) / 1000;
    files.push({ variant, name, bytes: (await copy.getFile()).size, chaptersSeconds });
  }
  await (await outputDirectory()).removeEntry(baseName);
  reply({ type: 'speech-done', stats, files, coverBytes: cover?.length ?? 0 });
}

const MP3_WORKER_URL = '/vendor/mediabunny/mediabunny-mp3-encoder.worker.js';

async function mp3Diagnosis(request: Extract<AssemblyRequest, { type: 'mp3-diagnose' }>) {
  const violations: string[] = [];
  self.addEventListener('securitypolicyviolation', (event) => {
    violations.push(`CSP en el worker: ${event.violatedDirective} bloqueó ${event.blockedURI}`);
  });
  const lines = await diagnoseMp3(MP3_WORKER_URL, SYNTHETIC_RATE, request.bitrate);
  reply({ type: 'mp3-diagnosis', lines: [...lines, ...violations] });
}

async function mp3Topics(request: Extract<AssemblyRequest, { type: 'mp3' }>) {
  await registerMp3Encoder(MP3_WORKER_URL);
  const perTopic = Math.round((request.minutes * 60) / request.topics / SYNTHETIC_CHAPTER_SECONDS);
  const files: Mp3File[] = [];
  let encodeSeconds = 0;
  for (let number = 1; number <= request.topics; number++) {
    const name = topicFileName(request.prefix, number);
    const { handle, writable } = await createOutputFile(name);
    const first = (number - 1) * perTopic;
    const stats = await encodeTopicMp3({
      target: opfsTarget(writable),
      topic: {
        number,
        title: `Tema sintético ${number}`,
        chapters: Array.from({ length: perTopic }, (_, index) => ({
          title: `Capítulo sintético ${first + index + 1}`,
          samples: () => syntheticSpeech(first + index, SYNTHETIC_CHAPTER_SECONDS, SYNTHETIC_RATE),
        })),
      },
      album: `MP3 por tema (${request.minutes} min)`,
      totalTopics: request.topics,
      sampleRate: SYNTHETIC_RATE,
      bitrate: request.bitrate,
    });
    encodeSeconds += stats.encodeSeconds;
    files.push({ name, bytes: (await handle.getFile()).size, audioSeconds: stats.audioSeconds });
    reply({ type: 'progress', done: number, total: request.topics, title: name });
  }
  const audioSeconds = files.reduce((sum, file) => sum + file.audioSeconds, 0);
  reply({ type: 'mp3-done', files, encodeSeconds, audioSeconds });
}

const fail = (error: unknown) => reply({ type: 'error', message: String(error) });

self.onmessage = (event: MessageEvent<AssemblyRequest>) => {
  const request = event.data;
  if (request.type === 'memory') memoryTest(request).catch(fail);
  else if (request.type === 'speech-start') speechAudiobook(request).catch(fail);
  else if (request.type === 'mp3') mp3Topics(request).catch(fail);
  else if (request.type === 'mp3-diagnose') mp3Diagnosis(request).catch(fail);
  else if (request.type === 'speech-chapter') {
    const samples = request.samples;
    queue?.push({ title: request.title, samples: () => samples });
  } else queue?.push(null);
};
