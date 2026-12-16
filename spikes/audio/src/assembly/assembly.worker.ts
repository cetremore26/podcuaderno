// Assembly worker: encodes and muxes in the background (05 §6.2, rule 4) and writes to OPFS.
import { createAacTrack } from './aacEncoder';
import {
  assembleAudiobook,
  opfsTarget,
  type AssemblyStats,
  type ChapterAudio,
} from './m4bAssembler';
import { addChapters, opfsFile } from './m4bChapters';
import { createOutputFile } from './opfsTarget';
import { syntheticSpeech } from './syntheticSpeech';

export const SYNTHETIC_RATE = 22_050;
/** 60 minutes in 120 chapters (plan §4.2, branch 4). */
export const SYNTHETIC_CHAPTER_SECONDS = 30;

export type AssemblyRequest = {
  type: 'memory';
  name: string;
  minutes: number;
  bitrate: number;
  forceWasm: boolean;
};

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

async function memoryTest(request: AssemblyRequest) {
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

self.onmessage = async (event: MessageEvent<AssemblyRequest>) => {
  try {
    await memoryTest(event.data);
  } catch (error) {
    reply({ type: 'error', message: String(error) });
  }
};
