import { describe, expect, it } from 'vitest';
import {
  decodeWav,
  encodeWav,
  readWavHeader,
  toPcm16,
  WAV_HEADER_BYTES,
  wavHeader,
  wavSeconds,
} from './wav';

describe('wav', () => {
  it('writes the header of a mono 16-bit PCM file', () => {
    const header = wavHeader(44_100, 22_050);
    const text = new TextDecoder().decode(header);
    expect(header).toHaveLength(WAV_HEADER_BYTES);
    expect(text.slice(0, 4)).toBe('RIFF');
    expect(text.slice(8, 16)).toBe('WAVEfmt ');
    expect(text.slice(36, 40)).toBe('data');
    expect(readWavHeader(header, WAV_HEADER_BYTES + 44_100)).toEqual({
      sampleRate: 22_050,
      dataBytes: 44_100,
    });
    expect(wavSeconds({ sampleRate: 22_050, dataBytes: 44_100 })).toBe(1);
  });

  it('round-trips samples, clamping what goes past ±1', () => {
    const file = encodeWav(Float32Array.of(0, 0.5, -0.5, 1, -1, 2, -2), 22_050);
    const decoded = decodeWav(file);
    expect(decoded?.sampleRate).toBe(22_050);
    const expected = [0, 0.5, -0.5, 1, -1, 1, -1];
    decoded?.samples.forEach((value, index) => expect(value).toBeCloseTo(expected[index], 4));
    expect(toPcm16(Float32Array.of(1))).toEqual(Uint8Array.of(0xff, 0x7f));
  });

  it('rejects a file cut short, a missing header or another format', () => {
    const file = encodeWav(new Float32Array(100), 22_050);
    expect(readWavHeader(file, file.length - 2)).toBeNull();
    expect(decodeWav(file.slice(0, file.length - 2))).toBeNull();
    expect(readWavHeader(new Uint8Array(WAV_HEADER_BYTES), 1000)).toBeNull();
    expect(readWavHeader(file.slice(0, 10), file.length)).toBeNull();
    const stereo = file.slice();
    new DataView(stereo.buffer).setUint16(22, 2, true);
    expect(decodeWav(stereo)).toBeNull();
    for (const offset of [8, 12, 36]) {
      const broken = file.slice();
      broken[offset] = 0;
      expect(decodeWav(broken), `offset ${offset}`).toBeNull();
    }
    for (const [offset, value] of [
      [20, 3],
      [34, 8],
    ]) {
      const other = file.slice();
      new DataView(other.buffer).setUint16(offset, value, true);
      expect(decodeWav(other), `offset ${offset}`).toBeNull();
    }
    const badRiff = file.slice();
    new DataView(badRiff.buffer).setUint32(4, 1, true);
    expect(decodeWav(badRiff)).toBeNull();
  });
});
