import { describe, expect, it } from 'vitest';
import { decimateByTwo, HalfBandDecimator } from './halfBandDecimator';

function tone(frequency: number, seconds = 0.2, rate = 44_100): Float32Array {
  return Float32Array.from({ length: Math.round(seconds * rate) }, (_, index) =>
    Math.sin((2 * Math.PI * frequency * index) / rate),
  );
}

/** RMS of the middle half, away from the edges of the filter. */
function rms(samples: Float32Array): number {
  const middle = samples.subarray(samples.length / 4, (3 * samples.length) / 4);
  return Math.sqrt(middle.reduce((sum, value) => sum + value * value, 0) / middle.length);
}

describe('HalfBandDecimator', () => {
  it('lets a 1 kHz tone through unchanged', () => {
    const input = tone(1000);
    expect(rms(decimateByTwo(input)) / rms(input)).toBeCloseTo(1, 2);
  });

  it('lowers a 15 kHz tone by more than 40 dB, so it does not fold back', () => {
    const input = tone(15_000);
    expect(20 * Math.log10(rms(decimateByTwo(input)) / rms(input))).toBeLessThan(-40);
  });

  it('gives half the samples, rounded up', () => {
    expect(decimateByTwo(new Float32Array(10))).toHaveLength(5);
    expect(decimateByTwo(new Float32Array(11))).toHaveLength(6);
    expect(decimateByTwo(new Float32Array(1))).toHaveLength(1);
    expect(decimateByTwo(new Float32Array(0))).toHaveLength(0);
  });

  it('gives the same output in pieces as all at once, and can start again', () => {
    const input = tone(3000, 0.01);
    const decimator = new HalfBandDecimator();
    const pieces: number[] = [];
    let offset = 0;
    for (const size of [1, 7, 64, 3, 200, 2, 1000]) {
      pieces.push(...decimator.process(input.subarray(offset, offset + size)));
      offset += size;
    }
    pieces.push(...decimator.flush());
    const whole = decimateByTwo(input);
    expect(pieces).toHaveLength(whole.length);
    pieces.forEach((value, index) => expect(value).toBeCloseTo(whole[index], 6));
    expect([...decimator.process(input), ...decimator.flush()]).toHaveLength(whole.length);
  });
});
