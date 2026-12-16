import {
  AudioSample,
  AudioSampleSource,
  EncodedAudioPacketSource,
  EncodedPacket,
} from 'mediabunny';
import { audioSpecificConfig, AAC_SAMPLE_RATES } from './audioSpecificConfig';
import { LinearResampler } from './resampler';

/** WebKit bug 328491: Safari's AAC encoder turns the first 1024 samples into silence. */
export const LEADING_SILENCE_SAMPLES = 1024;
/** Frames handed to the encoder at a time (about 1 s at 22 050 Hz). */
const FRAME = 22_050;

export interface AacOptions {
  readonly bitrate: number;
  /** Skip WebCodecs and use the WebAssembly encoder (FFmpeg's AAC, LGPL-2.1+). */
  readonly forceWasm?: boolean;
}

/** Writes mono PCM into an AAC track of a mediabunny output. */
export interface AacTrack {
  /** e.g. "webcodecs-aac 22050 Hz 64 kbps". */
  readonly label: string;
  readonly source: EncodedAudioPacketSource | AudioSampleSource;
  /** Rate of the samples in the file (the timeline of the chapters). */
  readonly fileRate: number;
  write(samples: Float32Array): Promise<void>;
  close(): Promise<void>;
}

/** The first configuration WebCodecs accepts: the model's own rate, then 44 100 and 48 000 Hz. */
export async function findWebCodecsConfig(
  inputRate: number,
  bitrate: number,
): Promise<AudioEncoderConfig | null> {
  if (typeof AudioEncoder === 'undefined') return null;
  const rates = [inputRate, 44_100, 48_000].filter(
    (rate, index, all) => all.indexOf(rate) === index && AAC_SAMPLE_RATES.includes(rate as never),
  );
  // Windows' platform encoder only takes 96 kbps and up, so a higher rate is tried last.
  for (const rate of rates) {
    for (const rateBitrate of [bitrate, 96_000]) {
      const config = {
        codec: 'mp4a.40.2',
        sampleRate: rate,
        numberOfChannels: 1,
        bitrate: rateBitrate,
      };
      try {
        if ((await AudioEncoder.isConfigSupported(config)).supported) return config;
      } catch {
        // try the next one
      }
    }
  }
  return null;
}

class WebCodecsAacTrack implements AacTrack {
  readonly label: string;
  readonly source = new EncodedAudioPacketSource('aac');
  readonly fileRate: number;
  private readonly encoder: AudioEncoder;
  private readonly resampler: LinearResampler;
  private chain: Promise<void> = Promise.resolve();
  private configSent = false;
  private failure: unknown = null;
  private written = 0;

  constructor(inputRate: number, config: AudioEncoderConfig) {
    this.fileRate = config.sampleRate;
    this.label = `webcodecs-aac ${config.sampleRate} Hz ${(config.bitrate ?? 0) / 1000} kbps`;
    this.resampler = new LinearResampler(inputRate, config.sampleRate);
    const description = audioSpecificConfig(config.sampleRate, 1);
    this.encoder = new AudioEncoder({
      output: (chunk) => {
        const packet = EncodedPacket.fromEncodedChunk(chunk);
        const meta = this.configSent
          ? undefined
          : {
              decoderConfig: {
                codec: 'mp4a.40.2',
                sampleRate: config.sampleRate,
                numberOfChannels: 1,
                description,
              },
            };
        this.configSent = true;
        this.chain = this.chain.then(() => this.source.add(packet, meta));
      },
      error: (error) => (this.failure = error),
    });
    this.encoder.configure(config);
  }

  async write(samples: Float32Array): Promise<void> {
    const data = this.resampler.process(samples);
    for (let start = 0; start < data.length; start += FRAME) {
      if (this.failure) throw this.failure;
      const frame = data.slice(start, start + FRAME);
      const audio = new AudioData({
        format: 'f32',
        sampleRate: this.fileRate,
        numberOfChannels: 1,
        numberOfFrames: frame.length,
        timestamp: Math.round((this.written * 1_000_000) / this.fileRate),
        data: frame,
      });
      this.encoder.encode(audio);
      audio.close();
      this.written += frame.length;
      if (this.encoder.encodeQueueSize > 8) await this.drain();
    }
    await this.chain;
  }

  async close(): Promise<void> {
    await this.encoder.flush();
    await this.chain;
    if (this.failure) throw this.failure;
    this.encoder.close();
    this.source.close();
  }

  private drain(): Promise<void> {
    return new Promise((resolve) => {
      const check = () => {
        if (this.encoder.encodeQueueSize <= 2) {
          this.encoder.removeEventListener('dequeue', check);
          resolve();
        }
      };
      this.encoder.addEventListener('dequeue', check);
      check();
    });
  }
}

let wasmRegistered = false;

/** FFmpeg's AAC encoder in WebAssembly (@mediabunny/aac-encoder), in its own worker file. */
async function registerWasmEncoder(): Promise<void> {
  if (wasmRegistered) return;
  (globalThis as Record<symbol, unknown>)[Symbol.for('@mediabunny/aac-encoder:workerUrl')] =
    '/vendor/mediabunny/mediabunny-aac-encoder.worker.js';
  const { registerAacEncoder } = await import('@mediabunny/aac-encoder');
  registerAacEncoder();
  wasmRegistered = true;
}

class WasmAacTrack implements AacTrack {
  readonly label: string;
  readonly source: AudioSampleSource;
  readonly fileRate: number;
  private written = 0;

  constructor(inputRate: number, bitrate: number) {
    this.fileRate = inputRate;
    this.label = `wasm-aac ${inputRate} Hz ${bitrate / 1000} kbps`;
    this.source = new AudioSampleSource({ codec: 'aac', bitrate });
  }

  async write(samples: Float32Array): Promise<void> {
    for (let start = 0; start < samples.length; start += FRAME) {
      const frame = samples.slice(start, start + FRAME);
      const sample = new AudioSample({
        data: frame,
        format: 'f32',
        numberOfChannels: 1,
        sampleRate: this.fileRate,
        timestamp: this.written / this.fileRate,
      });
      await this.source.add(sample);
      sample.close();
      this.written += frame.length;
    }
  }

  async close(): Promise<void> {
    this.source.close();
  }
}

/**
 * An AAC-LC mono track: WebCodecs when the browser has an AAC encoder (with a hand-written
 * AudioSpecificConfig), otherwise the WebAssembly encoder. Starts with 1024 samples of silence.
 */
export async function createAacTrack(inputRate: number, options: AacOptions): Promise<AacTrack> {
  const config = options.forceWasm ? null : await findWebCodecsConfig(inputRate, options.bitrate);
  let track: AacTrack;
  if (config) {
    track = new WebCodecsAacTrack(inputRate, config);
  } else {
    await registerWasmEncoder();
    track = new WasmAacTrack(inputRate, options.bitrate);
  }
  const write = track.write.bind(track);
  let first = true;
  return Object.assign(track, {
    write: async (samples: Float32Array) => {
      if (first) {
        first = false;
        await write(new Float32Array(LEADING_SILENCE_SAMPLES));
      }
      await write(samples);
    },
  });
}
