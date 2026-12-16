import { describe, expect, it } from 'vitest';
import { LEADING_SILENCE_SAMPLES } from './aacEncoder';
import { buildFake, FAKE_RATE as RATE } from './fakeAudiobook';
import { probeMp4 } from './mp4Probe';

describe('assembleAudiobook', () => {
  it('writes an MP4 with one AAC track of the expected length', async () => {
    const { bytes, starts } = await buildFake([4, 6]);
    const movie = probeMp4(bytes);
    expect(movie.audioTracks).toHaveLength(1);
    expect(movie.audioTracks[0].codec).toBe('mp4a.40.2');
    expect(movie.audioTracks[0].audio?.sample_rate).toBe(RATE);
    const seconds = movie.audioTracks[0].duration / movie.audioTracks[0].timescale;
    expect(seconds).toBeGreaterThan(9.9);
    expect(seconds).toBeLessThan(10.2);
    expect(starts[0]).toBe(0);
    expect(starts[1]).toBeCloseTo((LEADING_SILENCE_SAMPLES + 4 * RATE) / RATE, 6);
  });
});
