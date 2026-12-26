import { describe, expect, it, vi } from 'vitest';
import { SUPERTONIC_F3_INT8, voiceFiles } from '@/core/audio/models/catalog';
import {
  CHUNK_SILENCE_SECONDS,
  gaussianNoise,
  type ModelSource,
  SUPERTONIC_SPEED,
  SUPERTONIC_STEPS,
  SupertonicEngine,
  type SupertonicRuntime,
} from './supertonicEngine';

const RATE = 100;

/** A runtime whose texts last one second at speed 1 and whose audio is the step count. */
function fakeRuntime(): SupertonicRuntime & { steps: number[]; released: boolean } {
  return {
    sampleRate: RATE,
    latentChannels: 2,
    samplesPerFrame: 10,
    steps: [],
    released: false,
    textToIds: (prepared) => BigInt64Array.from([...prepared].map((char) => BigInt(char.length))),
    duration: () => Promise.resolve(1),
    encode: (ids) => Promise.resolve({ length: ids.length }),
    denoise(latent, frames, _text, step, steps) {
      expect(latent).toHaveLength(2 * frames);
      expect(steps).toBe(SUPERTONIC_STEPS);
      this.steps.push(step);
      return Promise.resolve(latent.map((value) => value + 1));
    },
    vocode: (latent, frames) => Promise.resolve(new Float32Array(frames * 10 + 5).fill(latent[0])),
    release() {
      this.released = true;
      return Promise.resolve();
    },
  };
}

function models(): ModelSource & { ensure: ReturnType<typeof vi.fn> } {
  return {
    ensure: vi.fn((_files, onProgress?: (loaded: number, total: number) => void) => {
      onProgress?.(50, 100);
      onProgress?.(100, 100);
      return Promise.resolve();
    }),
    load: () => Promise.resolve(new ArrayBuffer(0)),
  };
}

function engine(speed?: number) {
  const runtime = fakeRuntime();
  const source = models();
  const createRuntime = vi.fn(() => Promise.resolve(runtime));
  const voice = new SupertonicEngine({
    voice: SUPERTONIC_F3_INT8,
    models: source,
    createRuntime,
    threads: 4,
    speed,
    noise: (length) => new Float32Array(length),
  });
  return { voice, runtime, source, createRuntime };
}

describe('SupertonicEngine', () => {
  it('describes the voice, its revision and the speed for the segment keys', () => {
    expect(engine().voice.settings).toEqual({
      voice: 'supertonic-2-F3-int8',
      modelRevision: SUPERTONIC_F3_INT8.revision,
      speed: 1,
    });
    expect(engine(1.2).voice.settings.speed).toBe(1.2);
    expect(engine().voice.attribution).toContain('Supertone');
  });

  it('prepares the text without loading the model', () => {
    const { voice, createRuntime } = engine();
    expect(voice.prepare('Hola, 2 veces')).toEqual(['<es>Hola, dos veces.</es>']);
    expect(createRuntime).not.toHaveBeenCalled();
  });

  it('downloads the voice, then loads it once', async () => {
    const { voice, source, createRuntime } = engine();
    const progress = vi.fn();
    await voice.init(progress);
    await voice.init();
    expect(source.ensure).toHaveBeenCalledWith(
      voiceFiles(SUPERTONIC_F3_INT8),
      expect.any(Function),
    );
    expect(progress.mock.calls).toEqual([
      [{ stage: 'download', loaded: 50, total: 100 }],
      [{ stage: 'download', loaded: 100, total: 100 }],
      [{ stage: 'prepare' }],
    ]);
    expect(createRuntime).toHaveBeenCalledTimes(1);
    expect(createRuntime).toHaveBeenCalledWith(SUPERTONIC_F3_INT8.files, expect.any(Function), 4);
    const load = createRuntime.mock.calls[0] as unknown as [
      unknown,
      (file: unknown) => Promise<ArrayBuffer>,
    ];
    await expect(load[1](SUPERTONIC_F3_INT8.files.config)).resolves.toBeInstanceOf(ArrayBuffer);
  });

  it('refuses to synthesize before init', async () => {
    await expect(engine().voice.synthesize(['<es>Hola.</es>'])).rejects.toThrow('no está cargada');
  });

  it('runs every denoising step and cuts each chunk to its predicted length', async () => {
    const { voice, runtime } = engine();
    await voice.init();
    const audio = await voice.synthesize(['<es>Hola.</es>']);
    expect(runtime.steps).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(audio.sampleRate).toBe(RATE);
    // One second at speed 1.05 is 95 samples; the vocoder gave more.
    expect(audio.samples).toHaveLength(Math.floor(RATE / SUPERTONIC_SPEED));
    expect(audio.samples[0]).toBe(SUPERTONIC_STEPS);
  });

  it('puts 0.3 s of silence between chunks and follows the speed', async () => {
    const { voice } = engine(0.5);
    await voice.init();
    const audio = await voice.synthesize(['<es>Uno.</es>', '<es>Dos.</es>']);
    const chunk = Math.floor(RATE / (SUPERTONIC_SPEED * 0.5));
    const pause = CHUNK_SILENCE_SECONDS * RATE;
    expect(audio.samples).toHaveLength(chunk * 2 + pause);
    expect(audio.samples[chunk]).toBe(0);
    expect(audio.samples[chunk + pause]).toBe(SUPERTONIC_STEPS);
  });

  it('keeps the whole vocoder output when it is shorter than predicted', async () => {
    const { voice, runtime } = engine();
    runtime.vocode = () => Promise.resolve(new Float32Array(3));
    await voice.init();
    expect((await voice.synthesize(['<es>Hola.</es>'])).samples).toHaveLength(3);
  });

  it('starts from random noise by default', async () => {
    const runtime = fakeRuntime();
    const voice = new SupertonicEngine({
      voice: SUPERTONIC_F3_INT8,
      models: models(),
      createRuntime: () => Promise.resolve(runtime),
      threads: 1,
    });
    await voice.init();
    const audio = await voice.synthesize(['<es>Hola.</es>']);
    expect(audio.samples[0]).not.toBe(SUPERTONIC_STEPS);
  });

  it('releases the graphs once', async () => {
    const { voice, runtime } = engine();
    await voice.dispose();
    await voice.init();
    await voice.dispose();
    expect(runtime.released).toBe(true);
    await expect(voice.synthesize(['<es>Hola.</es>'])).rejects.toThrow();
  });
});

describe('gaussianNoise', () => {
  it('turns uniform numbers into standard normal noise', () => {
    const values = [0.5, 0, 0.00001, 0.25];
    let index = 0;
    const noise = gaussianNoise(2, () => values[index++]);
    expect(noise[0]).toBeCloseTo(Math.sqrt(-2 * Math.log(0.5)));
    expect(noise[1]).toBeCloseTo(0);
    const sample = gaussianNoise(4000);
    const mean = sample.reduce((sum, value) => sum + value, 0) / sample.length;
    expect(Math.abs(mean)).toBeLessThan(0.1);
  });
});
