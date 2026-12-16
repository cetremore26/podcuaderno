import { describe, expect, it } from 'vitest';
import { seededRandom, syntheticSpeech } from './syntheticSpeech';

describe('syntheticSpeech', () => {
  it('is deterministic per chapter and differs between chapters', () => {
    const a = syntheticSpeech(3, 2, 22_050);
    expect(syntheticSpeech(3, 2, 22_050)).toEqual(a);
    expect(syntheticSpeech(4, 2, 22_050)).not.toEqual(a);
  });

  it('has the requested length, pauses and a speech-like level', () => {
    const audio = syntheticSpeech(0, 10, 22_050);
    expect(audio).toHaveLength(220_500);
    const peak = audio.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
    expect(peak).toBeGreaterThan(0.2);
    expect(peak).toBeLessThanOrEqual(1);
    const silent = audio.filter((value) => value === 0).length;
    expect(silent / audio.length).toBeGreaterThan(0.1);
  });

  it('draws numbers in [0, 1)', () => {
    const random = seededRandom(42);
    for (let i = 0; i < 1000; i++) {
      const value = random();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});
