import { SUPERTONIC_FILES, type SupertonicVoice } from '../../models/supertonic';
import type {
  AudioClip,
  EngineReport,
  VoiceEngine,
  VoiceInfo,
  VoiceOptions,
} from '../../ports/VoiceEngine';
import { normalizeSpanish } from './spanishNormalizer';
import type { SupertonicRequest, SupertonicResponse } from './supertonic.worker';

/** Defaults of the official web example: 8 denoising steps and speed 1.05. */
export const SUPERTONIC_STEPS = 8;
export const SUPERTONIC_SPEED = 1.05;

/** Supertonic 2 on ONNX Runtime Web (WebAssembly), all four graphs in one worker. */
export class SupertonicEngine implements VoiceEngine {
  private readonly voice: SupertonicVoice;
  private readonly threads: number;
  private worker: Worker | null = null;
  private readonly pending = new Map<number, (response: SupertonicResponse) => void>();
  private nextId = 1;

  constructor(voice: SupertonicVoice, threads: number) {
    this.voice = voice;
    this.threads = threads;
  }

  async listVoices(): Promise<VoiceInfo[]> {
    return [{ id: this.voice.id, label: this.voice.label }];
  }

  async init(): Promise<EngineReport> {
    this.worker = new Worker(new URL('./supertonic.worker.ts', import.meta.url), {
      type: 'module',
    });
    this.worker.onmessage = (event: MessageEvent<SupertonicResponse>) => {
      const resolve = this.pending.get(event.data.id);
      this.pending.delete(event.data.id);
      resolve?.(event.data);
    };
    this.worker.onerror = (event) => {
      for (const resolve of this.pending.values())
        resolve({
          type: 'error',
          id: 0,
          message: event.message || 'El worker de Supertonic falló',
        });
      this.pending.clear();
    };
    const ready = await this.request(
      {
        type: 'init',
        files: { ...SUPERTONIC_FILES, style: this.voice.style },
        threads: this.threads,
      },
      0,
    );
    if (ready.type !== 'ready') throw new Error(ready.type === 'error' ? ready.message : 'init');
    return { initSeconds: ready.initSeconds, threads: ready.threads, executionProvider: 'wasm' };
  }

  async synthesize(text: string, options: VoiceOptions = {}): Promise<AudioClip> {
    if (!this.worker) throw new Error('El motor no está iniciado');
    const id = this.nextId++;
    const response = await this.request(
      {
        type: 'synth',
        id,
        text: normalizeSpanish(text),
        speed: SUPERTONIC_SPEED * (options.speed ?? 1),
        steps: SUPERTONIC_STEPS,
      },
      id,
    );
    if (response.type === 'error') throw new Error(response.message);
    if (response.type !== 'audio') throw new Error('Respuesta inesperada del worker');
    return { samples: response.samples, sampleRate: response.sampleRate };
  }

  dispose(): void {
    this.worker?.terminate();
    this.worker = null;
  }

  private request(message: SupertonicRequest, id: number): Promise<SupertonicResponse> {
    return new Promise((resolve) => {
      this.pending.set(id, resolve);
      this.worker!.postMessage(message);
    });
  }
}
