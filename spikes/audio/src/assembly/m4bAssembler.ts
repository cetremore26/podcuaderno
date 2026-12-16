import { Mp4OutputFormat, Output, StreamTarget, type MetadataTags, type Target } from 'mediabunny';
import type { AacTrack } from './aacEncoder';
import { LEADING_SILENCE_SAMPLES } from './aacEncoder';

/** Where a chapter starts on the timeline of the file, in seconds. */
export interface ChapterMark {
  readonly title: string;
  readonly start: number;
}

export interface AssemblyStats {
  readonly codec: string;
  /** Seconds spent producing PCM (speech or the synthetic generator). */
  readonly generateSeconds: number;
  /** Seconds spent encoding and writing the audio while it streams. */
  readonly encodeSeconds: number;
  /** Seconds of `finalize()`: the moov at the end of the file. */
  readonly muxSeconds: number;
  readonly audioSeconds: number;
  readonly chapters: ChapterMark[];
}

/** One chapter's audio, produced on demand so that only one chapter of PCM is alive. */
export interface ChapterAudio {
  readonly title: string;
  readonly samples: () => Promise<Float32Array> | Float32Array;
}

/**
 * Streams chapters of mono PCM into an M4A/M4B container (moov at the end, plan §1.1) and returns
 * where each chapter starts. The chapters themselves are added afterwards (m4bChapters.ts).
 */
export async function assembleAudiobook(params: {
  readonly target: Target;
  readonly track: AacTrack;
  readonly inputRate: number;
  readonly chapters: AsyncIterable<ChapterAudio> | Iterable<ChapterAudio>;
  readonly onChapter?: (index: number, title: string) => void;
  /** Title, author, album, genre and cover (`udta/meta/ilst`). */
  readonly metadata?: MetadataTags;
}): Promise<AssemblyStats> {
  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: false }),
    target: params.target,
  });
  output.addAudioTrack(params.track.source);
  if (params.metadata) output.setMetadataTags(params.metadata);
  await output.start();
  let generateSeconds = 0;
  let encodeSeconds = 0;
  let written = LEADING_SILENCE_SAMPLES;
  const chapters: ChapterMark[] = [];
  let index = 0;
  for await (const chapter of params.chapters) {
    let started = performance.now();
    const samples = await chapter.samples();
    generateSeconds += (performance.now() - started) / 1000;
    chapters.push({ title: chapter.title, start: index === 0 ? 0 : written / params.inputRate });
    started = performance.now();
    await params.track.write(samples);
    encodeSeconds += (performance.now() - started) / 1000;
    written += samples.length;
    params.onChapter?.(index, chapter.title);
    index += 1;
  }
  let started = performance.now();
  await params.track.close();
  encodeSeconds += (performance.now() - started) / 1000;
  started = performance.now();
  await output.finalize();
  return {
    codec: params.track.label,
    generateSeconds,
    encodeSeconds,
    muxSeconds: (performance.now() - started) / 1000,
    audioSeconds: written / params.inputRate,
    chapters,
  };
}

/** A mediabunny target that streams to an OPFS file. */
export function opfsTarget(writable: FileSystemWritableFileStream): StreamTarget {
  return new StreamTarget(writable as unknown as WritableStream, {
    chunked: true,
    chunkSize: 4 * 1024 * 1024,
  });
}
