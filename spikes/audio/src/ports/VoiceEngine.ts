/** Mono PCM audio, as the voice engines produce it (plan §1.1: Float32 at the model's rate). */
export interface AudioClip {
  readonly samples: Float32Array;
  readonly sampleRate: number;
}

export interface VoiceOptions {
  /** 1.0 is the trained speed; HU-17 asks for 0.8 to 1.2 (Piper's `length_scale` is its inverse). */
  readonly speed?: number;
}

export interface VoiceInfo {
  readonly id: string;
  readonly label: string;
}

/** Same shape as 05 §6.3, plus the lifecycle the spike needs to measure start-up and free memory. */
export interface VoiceEngine {
  listVoices(): Promise<VoiceInfo[]>;
  /** Loads the model from the cache and creates the inference session; returns how it went. */
  init(): Promise<EngineReport>;
  synthesize(text: string, options?: VoiceOptions): Promise<AudioClip>;
  dispose(): void;
}

export interface EngineReport {
  readonly initSeconds: number;
  readonly threads: number;
  readonly executionProvider: 'wasm' | 'webgpu';
}
