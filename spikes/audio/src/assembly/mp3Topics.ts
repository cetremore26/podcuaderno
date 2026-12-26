import {
  AudioSample,
  AudioSampleSource,
  BufferTarget,
  Mp3OutputFormat,
  Output,
  canEncodeAudio,
  type Target,
} from 'mediabunny';
import { SPIKE_ARTIST } from './audiobookMetadata';
import type { ChapterAudio } from './m4bAssembler';

/** Samples per `AudioSample` handed to the encoder (one MP3 frame is 1152 samples). */
const BLOCK = 4608;

let wasmRegistered = false;

/**
 * The LAME-based MP3 encoder of @mediabunny/mp3-encoder, with its worker served as a site file.
 * Always registered: Safari's WebCodecs says it encodes MP3 when asked with mediabunny's default
 * probe (48 kHz stereo) but rejects 22 050 Hz mono, so skipping LAME there broke the MP3 path.
 * A registered encoder wins over WebCodecs, so every browser uses the same encoder.
 */
export async function registerMp3Encoder(workerUrl?: string): Promise<void> {
  if (wasmRegistered) return;
  if (workerUrl) {
    (globalThis as Record<symbol, unknown>)[Symbol.for('@mediabunny/mp3-encoder:workerUrl')] =
      workerUrl;
  }
  const { registerMp3Encoder: register } = await import('@mediabunny/mp3-encoder');
  register();
  wasmRegistered = true;
}

function describe(error: unknown): string {
  if (error instanceof Error)
    return `${error.name}: ${error.message}${error.stack ? `\n${error.stack}` : ''}`;
  return String(error);
}

/**
 * Each step of the MP3 path, for the page: registering LAME, what mediabunny answers for the
 * spike's configuration, and two seconds encoded in memory. If registering says «ok» and
 * `canEncodeAudio` says «no», LAME went into another copy of mediabunny than the one encoding.
 */
export async function diagnoseMp3(
  workerUrl: string,
  sampleRate: number,
  bitrate: number,
): Promise<string[]> {
  const lines: string[] = [
    `AudioEncoder (WebCodecs): ${typeof AudioEncoder !== 'undefined' ? 'sí' : 'no'}`,
  ];
  try {
    await registerMp3Encoder(workerUrl);
    lines.push('Registro de LAME: ok');
  } catch (error) {
    lines.push(`Registro de LAME: error ${describe(error)}`);
  }
  try {
    const can = await canEncodeAudio('mp3', { numberOfChannels: 1, sampleRate, bitrate });
    lines.push(
      `canEncodeAudio mp3 ${sampleRate} Hz mono ${bitrate / 1000} kbps: ${can ? 'sí' : 'no'}`,
    );
  } catch (error) {
    lines.push(`canEncodeAudio: error ${describe(error)}`);
  }
  try {
    const target = new BufferTarget();
    const samples = new Float32Array(sampleRate * 2);
    for (let index = 0; index < samples.length; index++)
      samples[index] = 0.2 * Math.sin((2 * Math.PI * 220 * index) / sampleRate);
    await encodeTopicMp3({
      target,
      topic: {
        number: 1,
        title: 'Diagnóstico',
        chapters: [{ title: 'Tono', samples: () => samples }],
      },
      album: 'Diagnóstico MP3',
      totalTopics: 1,
      sampleRate,
      bitrate,
    });
    lines.push(`Codificar 2 s en memoria: ok, ${target.buffer?.byteLength ?? 0} bytes`);
  } catch (error) {
    lines.push(`Codificar 2 s en memoria: error ${describe(error)}`);
  }
  return lines;
}

/** One topic of the notebook: its title, its position and its chapters' audio, in order. */
export interface TopicAudio {
  readonly number: number;
  readonly title: string;
  readonly chapters: Iterable<ChapterAudio> | AsyncIterable<ChapterAudio>;
}

export interface Mp3TopicStats {
  readonly number: number;
  readonly title: string;
  readonly audioSeconds: number;
  readonly encodeSeconds: number;
}

/** ID3 tags of a topic file: the topic is the track, the notebook is the album (plan §4.2, branch 6). */
export function topicTags(topic: { number: number; title: string }, album: string, total: number) {
  return {
    title: `${topic.number}. ${topic.title}`,
    artist: SPIKE_ARTIST,
    albumArtist: SPIKE_ARTIST,
    album,
    trackNumber: topic.number,
    tracksTotal: total,
    genre: 'Audiobook',
  };
}

/** Encodes one topic as a mono MP3 into `target` (an OPFS stream in the browser). */
export async function encodeTopicMp3(params: {
  readonly target: Target;
  readonly topic: TopicAudio;
  readonly album: string;
  readonly totalTopics: number;
  readonly sampleRate: number;
  readonly bitrate: number;
}): Promise<Mp3TopicStats> {
  const output = new Output({ format: new Mp3OutputFormat(), target: params.target });
  const source = new AudioSampleSource({ codec: 'mp3', bitrate: params.bitrate });
  output.addAudioTrack(source);
  output.setMetadataTags(topicTags(params.topic, params.album, params.totalTopics));
  await output.start();
  const started = performance.now();
  let written = 0;
  for await (const chapter of params.topic.chapters) {
    const samples = await chapter.samples();
    for (let start = 0; start < samples.length; start += BLOCK) {
      const block = samples.slice(start, start + BLOCK);
      const sample = new AudioSample({
        data: block,
        format: 'f32',
        numberOfChannels: 1,
        sampleRate: params.sampleRate,
        timestamp: written / params.sampleRate,
      });
      await source.add(sample);
      sample.close();
      written += block.length;
    }
  }
  source.close();
  await output.finalize();
  return {
    number: params.topic.number,
    title: params.topic.title,
    audioSeconds: written / params.sampleRate,
    encodeSeconds: (performance.now() - started) / 1000,
  };
}

/** `mp3-tema-01.mp3`: sorted names, one file per topic. */
export function topicFileName(prefix: string, number: number): string {
  return `${prefix}-tema-${String(number).padStart(2, '0')}.mp3`;
}

/** The id of the results row of an MP3 file (`mp3-60-tema-03.mp3` → `mp3-60`). */
export function mp3RowId(fileName: string): string {
  return fileName.replace(/-tema-\d+\.mp3$/, '');
}
