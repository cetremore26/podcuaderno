import { afterEach, describe, expect, it, vi } from 'vitest';
import { SyntheticVoiceEngine } from './syntheticVoiceEngine';

describe('SyntheticVoiceEngine', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('prepares texts like Supertonic and names itself in the keys', () => {
    const voice = new SyntheticVoiceEngine();
    expect(voice.prepare('Hola')).toEqual(['<es>Hola.</es>']);
    expect(voice.settings).toEqual({ voice: 'synthetic', modelRevision: 'synthetic-1', speed: 1 });
    expect(voice.attribution).toContain('sintética');
  });

  it('reports a fake download only when asked, and loads once', async () => {
    const progress = vi.fn();
    const voice = new SyntheticVoiceEngine({ downloadBytes: 100 });
    await voice.init(progress);
    await voice.init(progress);
    expect(progress.mock.calls).toEqual([
      [{ stage: 'download', loaded: 50, total: 100 }],
      [{ stage: 'download', loaded: 100, total: 100 }],
      [{ stage: 'prepare' }],
    ]);
    const quiet = vi.fn();
    await new SyntheticVoiceEngine().init(quiet);
    expect(quiet).toHaveBeenCalledExactlyOnceWith({ stage: 'prepare' });
  });

  it('answers with a tone at 22 050 Hz as long as the text, faster at a higher speed', async () => {
    const voice = new SyntheticVoiceEngine({ secondsPerCharacter: 0.1 });
    await expect(voice.synthesize(['<es>Hola.</es>'])).rejects.toThrow('no está cargada');
    await voice.init();
    const audio = await voice.synthesize(['<es>Hola.</es>', '<es>Chao.</es>']);
    expect(audio.sampleRate).toBe(22_050);
    expect(audio.samples).toHaveLength(Math.round(28 * 0.1 * 22_050));
    expect(Math.max(...audio.samples.subarray(0, 100))).toBeLessThanOrEqual(0.1);
    const fast = new SyntheticVoiceEngine({ secondsPerCharacter: 0.1, speed: 2 });
    await fast.init();
    expect((await fast.synthesize(['<es>Hola.</es>'])).samples).toHaveLength(
      Math.round((14 * 0.1 * 22_050) / 2),
    );
    await voice.dispose();
    await expect(voice.synthesize(['<es>Hola.</es>'])).rejects.toThrow();
  });

  it('takes the time it is told per character', async () => {
    vi.useFakeTimers();
    const voice = new SyntheticVoiceEngine({ millisecondsPerCharacter: 10 });
    await voice.init();
    let done = false;
    const pending = voice.synthesize(['<es>Hola.</es>']).then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(139);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(done).toBe(true);
  });
});
