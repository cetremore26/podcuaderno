import { prepareSupertonicText } from '@/core/audio/adapters/supertonic/supertonicText';
import { STORAGE_SAMPLE_RATE } from '@/core/audio/pcm/pcm';
import type { InitListener, SpeechAudio, VoiceEngine } from '@/core/audio/ports/VoiceEngine';
import type { VoiceSettings } from '@/core/audio/script/segmentKey';
import type { PreparedText } from '@/core/audio/script/types';

export interface SyntheticVoiceOptions {
  /** Seconds of audio per character read (a real voice says about 12 characters a second). */
  readonly secondsPerCharacter?: number;
  /** Time it takes per character, so a test can stop a generation half way. */
  readonly millisecondsPerCharacter?: number;
  /** Bytes the fake download reports; 0 skips it. */
  readonly downloadBytes?: number;
  readonly speed?: number;
}

const wait = (milliseconds: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, milliseconds);
  });

/**
 * A voice for tests and the E2E stack (VITE_VOICE_ENGINE=synthetic, ADR-0021): it downloads
 * nothing and answers each text with a quiet 440 Hz tone whose length follows the text. It prepares
 * texts like Supertonic, so segment keys change exactly when they would with the real voice.
 */
export class SyntheticVoiceEngine implements VoiceEngine {
  readonly settings: VoiceSettings;
  readonly attribution = 'Voz sintética de prueba.';
  private readonly secondsPerCharacter: number;
  private readonly millisecondsPerCharacter: number;
  private readonly downloadBytes: number;
  private ready = false;

  constructor(options: SyntheticVoiceOptions = {}) {
    this.secondsPerCharacter = options.secondsPerCharacter ?? 0.01;
    this.millisecondsPerCharacter = options.millisecondsPerCharacter ?? 0;
    this.downloadBytes = options.downloadBytes ?? 0;
    this.settings = { voice: 'synthetic', modelRevision: 'synthetic-1', speed: options.speed ?? 1 };
  }

  prepare(text: string): PreparedText {
    return prepareSupertonicText(text);
  }

  async init(onProgress: InitListener = () => {}): Promise<void> {
    if (this.ready) return;
    if (this.downloadBytes > 0) {
      onProgress({ stage: 'download', loaded: this.downloadBytes / 2, total: this.downloadBytes });
      onProgress({ stage: 'download', loaded: this.downloadBytes, total: this.downloadBytes });
    }
    onProgress({ stage: 'prepare' });
    this.ready = true;
  }

  async synthesize(prepared: PreparedText): Promise<SpeechAudio> {
    if (!this.ready) throw new Error('La voz no está cargada');
    const characters = prepared.reduce((total, chunk) => total + chunk.length, 0);
    if (this.millisecondsPerCharacter > 0) await wait(characters * this.millisecondsPerCharacter);
    const length = Math.round(
      (characters * this.secondsPerCharacter * STORAGE_SAMPLE_RATE) / this.settings.speed,
    );
    const samples = Float32Array.from(
      { length },
      (_, index) => 0.1 * Math.sin((2 * Math.PI * 440 * index) / STORAGE_SAMPLE_RATE),
    );
    return { samples, sampleRate: STORAGE_SAMPLE_RATE };
  }

  async dispose(): Promise<void> {
    this.ready = false;
  }
}
