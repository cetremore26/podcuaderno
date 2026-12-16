import { describe, expect, it } from 'vitest';
import { concat, silence } from './pcm';
import { encodeWav } from './wav';

describe('encodeWav', () => {
  it('writes a mono 16-bit header and clamps the samples', () => {
    const wav = new DataView(encodeWav(Float32Array.from([0, 1, -1, 2]), 22_050));
    const tag = (offset: number) => String.fromCharCode(...new Uint8Array(wav.buffer, offset, 4));
    expect(tag(0)).toBe('RIFF');
    expect(tag(8)).toBe('WAVE');
    expect(wav.getUint16(22, true)).toBe(1);
    expect(wav.getUint32(24, true)).toBe(22_050);
    expect(wav.getUint32(40, true)).toBe(8);
    expect(wav.getInt16(46, true)).toBe(0x7fff);
    expect(wav.getInt16(48, true)).toBe(-0x8000);
    expect(wav.getInt16(50, true)).toBe(0x7fff);
  });
});

describe('pcm', () => {
  it('makes silence of the right length and joins clips', () => {
    expect(silence(0.6, 22_050)).toHaveLength(13_230);
    expect([
      ...concat([Float32Array.from([1]), new Float32Array(0), Float32Array.from([2, 3])]),
    ]).toEqual([1, 2, 3]);
  });
});
