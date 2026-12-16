import { describe, expect, it } from 'vitest';
import { estimateRemaining, formatDuration, voiceMetrics } from './metrics';

describe('voiceMetrics', () => {
  it('derives RTF, characters per second and minutes for 20 000 characters', () => {
    const metrics = voiceMetrics({
      workSeconds: 300,
      audioSamples: 22_050 * 1500,
      sampleRate: 22_050,
      characters: 20_000,
    });
    expect(metrics.audioMinutes).toBe(25);
    expect(metrics.rtf).toBe(0.2);
    expect(metrics.charactersPerSecond).toBeCloseTo(66.667, 3);
    expect(metrics.minutesFor20000).toBe(5);
  });

  it('scales the minutes when only part of the corpus was read', () => {
    const metrics = voiceMetrics({
      workSeconds: 30,
      audioSamples: 22_050,
      sampleRate: 22_050,
      characters: 1_000,
    });
    expect(metrics.minutesFor20000).toBe(10);
  });
});

describe('estimateRemaining', () => {
  it('extrapolates from the rate so far', () => {
    expect(estimateRemaining(25, 100, 10)).toBe(30);
    expect(estimateRemaining(0, 100, 10)).toBeNull();
    expect(estimateRemaining(100, 100, 10)).toBe(0);
  });
});

describe('formatDuration', () => {
  it('writes minutes and seconds', () => {
    expect(formatDuration(125.4)).toBe('2 min 5 s');
    expect(formatDuration(9.6)).toBe('10 s');
    expect(formatDuration(null)).toBe('—');
  });
});
