import { describe, expect, it } from 'vitest';
import { LinearResampler } from './resampler';

describe('LinearResampler', () => {
  it('passes the audio through when the rates match', () => {
    const input = Float32Array.from([1, 2, 3]);
    expect(new LinearResampler(22_050, 22_050).process(input)).toBe(input);
  });

  it('doubles the rate with interpolated midpoints, across chunks', () => {
    const resampler = new LinearResampler(22_050, 44_100);
    const first = [...resampler.process(Float32Array.from([0, 2]))];
    const second = [...resampler.process(Float32Array.from([4, 6]))];
    expect([...first, ...second]).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('keeps the expected number of samples over a long stream', () => {
    const resampler = new LinearResampler(22_050, 48_000);
    let produced = 0;
    for (let chunk = 0; chunk < 10; chunk++) {
      produced += resampler.process(new Float32Array(22_050)).length;
    }
    expect(Math.abs(produced - 480_000)).toBeLessThanOrEqual(3);
  });
});
