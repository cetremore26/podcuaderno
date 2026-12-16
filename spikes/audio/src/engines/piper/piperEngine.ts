import type { PiperVoice } from '../../models/catalog';
import { loadModelFile } from '../../models/modelCache';
import type {
  AudioClip,
  EngineReport,
  VoiceEngine,
  VoiceInfo,
  VoiceOptions,
} from '../../ports/VoiceEngine';
import { PhonemizerClient } from './phonemizerClient';
import { concat } from '../../audio/pcm';
import { prepareSentences, type PhonemeConfig } from './phonemes';
import type { TtsRequest, TtsResponse } from './tts.worker';

/** The fields of a Piper `.onnx.json` the engine reads. */
interface PiperConfig {
  readonly audio: { readonly sample_rate: number };
  readonly espeak: { readonly voice: string };
  readonly inference: {
    readonly noise_scale: number;
    readonly length_scale: number;
    readonly noise_w: number;
  };
  readonly phoneme_id_map: Record<string, number[]>;
  readonly vowel_clusters?: string[][];
}

/** Piper on ONNX Runtime Web: espeak-ng in one worker, inference in another (plan §2.4). */
export class PiperEngine implements VoiceEngine {
  private readonly voice: PiperVoice;
  private readonly threads: number;
  private phonemizer: PhonemizerClient | null = null;
  private tts: Worker | null = null;
  private config: PiperConfig | null = null;
  private readonly pending = new Map<number, (response: TtsResponse) => void>();
  private nextId = 1;

  constructor(voice: PiperVoice, threads: number) {
    this.voice = voice;
    this.threads = threads;
  }

  async listVoices(): Promise<VoiceInfo[]> {
    return [{ id: this.voice.id, label: this.voice.label }];
  }

  async init(): Promise<EngineReport> {
    const started = performance.now();
    this.config = JSON.parse(new TextDecoder().decode(await loadModelFile(this.voice.config)));
    this.phonemizer = new PhonemizerClient();
    this.tts = new Worker(new URL('./tts.worker.ts', import.meta.url), { type: 'module' });
    this.tts.onmessage = (event: MessageEvent<TtsResponse>) => this.onResponse(event.data);
    const ready = await this.request(
      { type: 'init', model: this.voice.model, threads: this.threads },
      0,
    );
    if (ready.type !== 'ready') throw new Error(ready.type === 'error' ? ready.message : 'init');
    // Warm the phonemizer too, so the first concept does not pay for loading espeak-ng.
    await this.phonemizer.phonemize(this.config!.espeak.voice, 'Hola.');
    return {
      initSeconds: (performance.now() - started) / 1000,
      threads: ready.threads,
      executionProvider: 'wasm',
    };
  }

  async synthesize(text: string, options: VoiceOptions = {}): Promise<AudioClip> {
    const config = this.config;
    if (!config || !this.phonemizer) throw new Error('El motor no está iniciado');
    const raw = await this.phonemizer.phonemize(config.espeak.voice, text);
    const phonemeConfig: PhonemeConfig = {
      phonemeIdMap: config.phoneme_id_map,
      vowelClusters: config.vowel_clusters ?? [],
    };
    const lengthScale = config.inference.length_scale / (options.speed ?? 1);
    const parts: Float32Array[] = [];
    for (const sentence of prepareSentences(raw, phonemeConfig)) {
      const id = this.nextId++;
      const response = await this.request(
        {
          type: 'synth',
          id,
          ids: sentence.ids,
          speakerId: this.voice.speaker?.id ?? null,
          scales: [
            this.voice.noiseScale ?? config.inference.noise_scale,
            lengthScale,
            config.inference.noise_w,
          ],
        },
        id,
      );
      if (response.type === 'error') throw new Error(response.message);
      if (response.type === 'audio') parts.push(response.samples);
    }
    return { samples: concat(parts), sampleRate: config.audio.sample_rate };
  }

  dispose(): void {
    this.tts?.terminate();
    this.phonemizer?.dispose();
    this.tts = null;
    this.phonemizer = null;
  }

  private request(message: TtsRequest, id: number): Promise<TtsResponse> {
    return new Promise((resolve) => {
      this.pending.set(id, resolve);
      this.tts!.postMessage(message);
    });
  }

  private onResponse(response: TtsResponse) {
    const id = response.type === 'ready' ? 0 : response.id;
    if (id === undefined) {
      // An error outside a request (e.g. while loading): fail everything that is waiting.
      for (const resolve of this.pending.values()) resolve(response);
      this.pending.clear();
      return;
    }
    const resolve = this.pending.get(id);
    this.pending.delete(id);
    resolve?.(response);
  }
}
