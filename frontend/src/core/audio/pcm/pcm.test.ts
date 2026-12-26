import { describe, expect, it } from 'vitest';
import { concat, silence, STORAGE_SAMPLE_RATE, toStorageRate } from './pcm';

describe('pcm', () => {
  it('joins clips and makes silences', () => {
    expect(concat([Float32Array.of(1), Float32Array.of(2, 3)])).toEqual(Float32Array.of(1, 2, 3));
    expect(silence(0.6, 100)).toEqual(new Float32Array(60));
  });

  it('brings audio to 22 050 Hz', () => {
    const stored = Float32Array.of(0.1, 0.2);
    expect(toStorageRate(stored, STORAGE_SAMPLE_RATE)).toBe(stored);
    expect(toStorageRate(new Float32Array(100), 44_100)).toHaveLength(50);
    expect(() => toStorageRate(stored, 16_000)).toThrow('16000 Hz');
  });
});
