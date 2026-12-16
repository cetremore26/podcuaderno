import { describe, expect, it } from 'vitest';
import { audioSpecificConfig } from './audioSpecificConfig';

describe('audioSpecificConfig', () => {
  it('writes AAC-LC mono at 22 050, 44 100 and 48 000 Hz', () => {
    expect([...audioSpecificConfig(22_050, 1)]).toEqual([0x13, 0x88]);
    expect([...audioSpecificConfig(44_100, 1)]).toEqual([0x12, 0x08]);
    expect([...audioSpecificConfig(48_000, 1)]).toEqual([0x11, 0x88]);
  });

  it('writes stereo too', () => {
    expect([...audioSpecificConfig(44_100, 2)]).toEqual([0x12, 0x10]);
  });

  it('rejects rates and channel counts AAC cannot signal with an index', () => {
    expect(() => audioSpecificConfig(22_000, 1)).toThrow();
    expect(() => audioSpecificConfig(22_050, 0)).toThrow();
  });
});
