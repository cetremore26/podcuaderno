/*
 * Supertonic 2 inference, adapted from web/helper.js of supertone-inc/supertonic (commit 1e9799e),
 * MIT License, Copyright (c) 2025 Supertone Inc. (full notice in supertonicText.ts). Changes: the
 * flow-matching loop apart from ONNX Runtime, flat typed arrays and each chunk cut to its predicted
 * length.
 */
import type { ModelFile, SupertonicFiles, VoiceDefinition } from '@/core/audio/models/catalog';
import { voiceFiles } from '@/core/audio/models/catalog';
import { concat, silence } from '@/core/audio/pcm/pcm';
import type { InitListener, SpeechAudio, VoiceEngine } from '@/core/audio/ports/VoiceEngine';
import type { VoiceSettings } from '@/core/audio/script/segmentKey';
import type { PreparedText } from '@/core/audio/script/types';
import { prepareSupertonicText } from './supertonicText';

/** Defaults of the official web example: speed 1.05 is the normal speed, with 8 denoising steps. */
export const SUPERTONIC_SPEED = 1.05;
export const SUPERTONIC_STEPS = 8;
/** Pause between the chunks of one text, as in the example. */
export const CHUNK_SILENCE_SECONDS = 0.3;

/** The text as the model encodes it; only the runtime knows what is inside. */
export interface EncodedText {
  readonly length: number;
}

/** The four ONNX graphs of Supertonic, behind an interface so the flow can be tested without them. */
export interface SupertonicRuntime {
  readonly sampleRate: number;
  /** Channels of the latent (latent_dim × chunk_compress_factor). */
  readonly latentChannels: number;
  /** Samples of audio per latent frame (base_chunk_size × chunk_compress_factor). */
  readonly samplesPerFrame: number;
  textToIds(prepared: string): BigInt64Array;
  /** Seconds the text lasts at speed 1. */
  duration(ids: BigInt64Array): Promise<number>;
  encode(ids: BigInt64Array): Promise<EncodedText>;
  denoise(
    latent: Float32Array,
    frames: number,
    text: EncodedText,
    step: number,
    steps: number,
  ): Promise<Float32Array>;
  vocode(latent: Float32Array, frames: number): Promise<Float32Array>;
  release(): Promise<void>;
}

export type CreateSupertonicRuntime = (
  files: SupertonicFiles,
  load: (file: ModelFile) => Promise<ArrayBuffer>,
  threads: number,
) => Promise<SupertonicRuntime>;

/** Where the model files come from: downloaded once and verified (ModelStore). */
export interface ModelSource {
  ensure(
    files: readonly ModelFile[],
    onProgress?: (loaded: number, total: number) => void,
  ): Promise<void>;
  load(file: ModelFile): Promise<ArrayBuffer>;
}

export interface SupertonicEngineOptions {
  readonly voice: VoiceDefinition;
  readonly models: ModelSource;
  readonly createRuntime: CreateSupertonicRuntime;
  readonly threads: number;
  /** Speed the user chose; 1 is the normal speed. */
  readonly speed?: number;
  /** Standard normal noise of the initial latent. */
  readonly noise?: (length: number) => Float32Array;
}

/** Standard normal noise (Box–Muller), as the example samples the initial latent. */
export function gaussianNoise(length: number, random: () => number = Math.random): Float32Array {
  const out = new Float32Array(length);
  for (let index = 0; index < length; index++) {
    const u1 = Math.max(0.0001, random());
    const u2 = random();
    out[index] = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  }
  return out;
}

/** Supertonic 2 on ONNX Runtime Web; it runs inside the speech worker (docs/05 §6.2, rule 4). */
export class SupertonicEngine implements VoiceEngine {
  readonly settings: VoiceSettings;
  readonly attribution: string;
  private readonly options: SupertonicEngineOptions;
  private readonly noise: (length: number) => Float32Array;
  private runtime: SupertonicRuntime | null = null;

  constructor(options: SupertonicEngineOptions) {
    this.options = options;
    this.noise = options.noise ?? gaussianNoise;
    this.attribution = options.voice.attribution;
    this.settings = {
      voice: options.voice.id,
      modelRevision: options.voice.revision,
      speed: options.speed ?? 1,
    };
  }

  prepare(text: string): PreparedText {
    return prepareSupertonicText(text);
  }

  async init(onProgress: InitListener = () => {}): Promise<void> {
    if (this.runtime) return;
    const { voice, models, createRuntime, threads } = this.options;
    await models.ensure(voiceFiles(voice), (loaded, total) =>
      onProgress({ stage: 'download', loaded, total }),
    );
    onProgress({ stage: 'prepare' });
    this.runtime = await createRuntime(voice.files, (file) => models.load(file), threads);
  }

  async synthesize(prepared: PreparedText): Promise<SpeechAudio> {
    const runtime = this.runtime;
    if (!runtime) throw new Error('La voz no está cargada');
    const parts: Float32Array[] = [];
    for (const chunk of prepared) {
      if (parts.length > 0) parts.push(silence(CHUNK_SILENCE_SECONDS, runtime.sampleRate));
      parts.push(await this.chunk(runtime, chunk));
    }
    return { samples: concat(parts), sampleRate: runtime.sampleRate };
  }

  async dispose(): Promise<void> {
    const runtime = this.runtime;
    this.runtime = null;
    await runtime?.release();
  }

  private async chunk(runtime: SupertonicRuntime, chunk: string): Promise<Float32Array> {
    const ids = runtime.textToIds(chunk);
    const seconds = (await runtime.duration(ids)) / (SUPERTONIC_SPEED * this.settings.speed);
    const text = await runtime.encode(ids);
    const length = Math.floor(seconds * runtime.sampleRate);
    const frames = Math.max(1, Math.ceil(length / runtime.samplesPerFrame));
    let latent = this.noise(runtime.latentChannels * frames);
    for (let step = 0; step < SUPERTONIC_STEPS; step++) {
      latent = await runtime.denoise(latent, frames, text, step, SUPERTONIC_STEPS);
    }
    const audio = await runtime.vocode(latent, frames);
    return audio.slice(0, Math.min(audio.length, length));
  }
}
