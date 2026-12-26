import type { VoiceSettings } from '@/core/audio/script/segmentKey';
import type { PreparedText } from '@/core/audio/script/types';

/** Mono samples between -1 and 1 at their sample rate. */
export interface SpeechAudio {
  readonly samples: Float32Array;
  readonly sampleRate: number;
}

/** What `init` is doing: downloading the voice (only the first time) or loading it. */
export type InitProgress =
  | { readonly stage: 'download'; readonly loaded: number; readonly total: number }
  | { readonly stage: 'prepare' };

export type InitListener = (progress: InitProgress) => void;

/**
 * A voice that turns text into speech (docs/05 §6.3). `prepare` is pure, so the key of a segment
 * is known without loading the model; `synthesize` needs `init` first.
 */
export interface VoiceEngine {
  /** The voice, its model revision and the speed: part of the key of every segment. */
  readonly settings: VoiceSettings;
  /** What the description of the voice says on the page (B35). */
  readonly attribution: string;
  prepare(text: string): PreparedText;
  init(onProgress?: InitListener): Promise<void>;
  synthesize(prepared: PreparedText): Promise<SpeechAudio>;
  dispose(): Promise<void>;
}
