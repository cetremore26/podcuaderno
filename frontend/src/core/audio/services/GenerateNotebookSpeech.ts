import { silence, STORAGE_SAMPLE_RATE, toStorageRate } from '@/core/audio/pcm/pcm';
import type { AudioLocation, AudioStore } from '@/core/audio/ports/AudioStore';
import type { InitProgress, VoiceEngine } from '@/core/audio/ports/VoiceEngine';
import { type Digest, type SegmentKey, segmentKey } from '@/core/audio/script/segmentKey';
import type { PreparedText, SpeechScript, SpeechSegment } from '@/core/audio/script/types';

/** A part of a segment as the engine will read it. */
export type PreparedPart =
  | { readonly kind: 'text'; readonly prepared: PreparedText }
  | { readonly kind: 'silence'; readonly seconds: number };

/** A segment of the script with its key and its prepared texts. */
export interface PlannedSegment {
  readonly segment: SpeechSegment;
  readonly key: SegmentKey;
  readonly parts: readonly PreparedPart[];
  /** Prepared characters: what the progress counts (ADR-0021 §11). */
  readonly characters: number;
}

/**
 * The key and the prepared texts of every segment, without loading the model. The page uses it to
 * tell which concepts are ready and which changed; the generation, to know what to skip.
 */
export async function planSpeech(
  script: SpeechScript,
  voice: Pick<VoiceEngine, 'settings' | 'prepare'>,
  digest: Digest,
): Promise<PlannedSegment[]> {
  const planned: PlannedSegment[] = [];
  for (const segment of script.segments) {
    const prepared = new Map<string, PreparedText>();
    const prepare = (text: string) => {
      const known = prepared.get(text);
      if (known) return known;
      const result = voice.prepare(text);
      prepared.set(text, result);
      return result;
    };
    const parts: PreparedPart[] = segment.parts.map((part) =>
      part.kind === 'text' ? { kind: 'text', prepared: prepare(part.text) } : part,
    );
    const characters = parts.reduce(
      (total, part) =>
        total +
        (part.kind === 'text' ? part.prepared.reduce((sum, chunk) => sum + chunk.length, 0) : 0),
      0,
    );
    const key = await segmentKey(segment, voice.settings, prepare, digest);
    planned.push({ segment, key, parts, characters });
  }
  return planned;
}

/** Characters and segments done out of the whole script, counting what was already there. */
export interface GenerationCount {
  readonly doneSegments: number;
  readonly totalSegments: number;
  readonly doneCharacters: number;
  readonly totalCharacters: number;
}

export type GenerationEvent =
  | ({ readonly type: 'started' } & GenerationCount)
  | { readonly type: 'voice'; readonly progress: InitProgress }
  | { readonly type: 'segment'; readonly segment: SpeechSegment; readonly key: SegmentKey }
  | ({ readonly type: 'progress'; readonly key: SegmentKey } & GenerationCount)
  | {
      readonly type: 'finished';
      readonly generatedSegments: number;
      /** Seconds the generation took, and seconds of audio it made. */
      readonly seconds: number;
      readonly audioSeconds: number;
    };

export type GenerationListener = (event: GenerationEvent) => void;

/** The engine failed on one segment; what was generated before it is kept. */
export class SegmentGenerationError extends Error {
  readonly segment: SpeechSegment;

  constructor(segment: SpeechSegment, cause: unknown) {
    super(`No se pudo generar «${segment.title}»`, { cause });
    this.name = 'SegmentGenerationError';
    this.segment = segment;
  }
}

function isQuotaError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'QuotaExceededError';
}

/**
 * Generates the speech of a notebook (docs/05 §6.3, ADR-0021): skips the segments whose key is
 * already stored, synthesizes the rest in order, writes each one as it goes and, when the whole
 * script is there, deletes the segments that are no longer in it. It runs in the speech worker.
 */
export class GenerateNotebookSpeech {
  private readonly voice: VoiceEngine;
  private readonly store: AudioStore;
  private readonly digest: Digest;
  private readonly now: () => number;

  constructor(
    voice: VoiceEngine,
    store: AudioStore,
    digest: Digest,
    now: () => number = () => performance.now(),
  ) {
    this.voice = voice;
    this.store = store;
    this.digest = digest;
    this.now = now;
  }

  async execute(
    script: SpeechScript,
    location: AudioLocation,
    listener: GenerationListener,
  ): Promise<void> {
    const started = this.now();
    const plan = await planSpeech(script, this.voice, this.digest);
    const stored = await this.store.keys(location);
    const pending = plan.filter((item) => !stored.has(item.key));
    const count = {
      doneSegments: plan.length - pending.length,
      totalSegments: plan.length,
      doneCharacters: plan.reduce(
        (total, item) => total + (stored.has(item.key) ? item.characters : 0),
        0,
      ),
      totalCharacters: plan.reduce((total, item) => total + item.characters, 0),
    };
    listener({ type: 'started', ...count });

    let audioSamples = 0;
    if (pending.length > 0) {
      await this.voice.init((progress) => listener({ type: 'voice', progress }));
    }
    for (const item of pending) {
      listener({ type: 'segment', segment: item.segment, key: item.key });
      audioSamples += await this.generate(item, location);
      count.doneSegments++;
      count.doneCharacters += item.characters;
      listener({ type: 'progress', key: item.key, ...count });
    }
    await this.store.retain(location, new Set(plan.map((item) => item.key)));
    listener({
      type: 'finished',
      generatedSegments: pending.length,
      seconds: (this.now() - started) / 1000,
      audioSeconds: audioSamples / STORAGE_SAMPLE_RATE,
    });
  }

  /** Writes one segment and returns its length in samples. */
  private async generate(item: PlannedSegment, location: AudioLocation): Promise<number> {
    const writer = await this.store.create(location, item.key, STORAGE_SAMPLE_RATE);
    let samples = 0;
    try {
      for (const part of item.parts) {
        const audio =
          part.kind === 'silence'
            ? silence(part.seconds, STORAGE_SAMPLE_RATE)
            : await this.speak(part.prepared);
        writer.write(audio);
        samples += audio.length;
      }
      writer.commit();
      return samples;
    } catch (error) {
      await writer.abort();
      if (isQuotaError(error)) throw error;
      throw new SegmentGenerationError(item.segment, error);
    }
  }

  private async speak(prepared: PreparedText): Promise<Float32Array> {
    const audio = await this.voice.synthesize(prepared);
    return toStorageRate(audio.samples, audio.sampleRate);
  }
}
