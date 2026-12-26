import { describe, expect, it } from 'vitest';
import { AVERAGE_WINDOW, ProgressEstimator } from './progressEstimator';

function estimator(doneCharacters = 0, totalCharacters = 1000) {
  let clock = 0;
  const progress = new ProgressEstimator(
    { doneSegments: 0, totalSegments: 10, doneCharacters, totalCharacters },
    () => clock,
  );
  const segment = (seconds: number, characters: number) => {
    progress.segmentStarted();
    clock += seconds * 1000;
    progress.segmentDone(characters);
  };
  return { progress, segment, wait: (seconds: number) => (clock += seconds * 1000) };
}

describe('ProgressEstimator', () => {
  it('counts what was already generated in the percent, rounded down', () => {
    const { progress, segment } = estimator(250);
    expect(progress.snapshot()).toEqual({ percent: 25, secondsLeft: null });
    segment(1, 9);
    expect(progress.snapshot().percent).toBe(25);
    segment(1, 741);
    expect(progress.snapshot().percent).toBe(100);
  });

  it('is calculating until two segments are generated', () => {
    const { progress, segment } = estimator();
    segment(2, 100);
    expect(progress.snapshot().secondsLeft).toBeNull();
    segment(2, 100);
    // 4 s for 200 characters, 800 left.
    expect(progress.snapshot().secondsLeft).toBe(16);
  });

  it('estimates after 20 s with a single long segment', () => {
    const { progress, segment, wait } = estimator();
    segment(15, 100);
    expect(progress.snapshot().secondsLeft).toBeNull();
    progress.segmentStarted();
    wait(5);
    expect(progress.snapshot().secondsLeft).toBe(135);
  });

  it('follows the last segments, not the slow first ones', () => {
    const { progress, segment } = estimator(0, 10_000);
    segment(100, 100);
    for (let index = 0; index < AVERAGE_WINDOW; index++) segment(1, 100);
    const left = 10_000 - 100 * (AVERAGE_WINDOW + 1);
    expect(progress.snapshot().secondsLeft).toBeCloseTo(left / 100);
  });

  it('handles an empty script and a segment that was not timed', () => {
    expect(estimator(0, 0).progress.snapshot()).toEqual({ percent: 100, secondsLeft: null });
    const { progress } = estimator();
    progress.segmentDone(500);
    expect(progress.snapshot()).toEqual({ percent: 50, secondsLeft: null });
    const empty = estimator();
    empty.segment(1, 0);
    empty.segment(1, 0);
    expect(empty.progress.snapshot().secondsLeft).toBe(0);
  });

  it('uses the clock of the page by default', () => {
    const progress = new ProgressEstimator({
      doneSegments: 0,
      totalSegments: 1,
      doneCharacters: 0,
      totalCharacters: 10,
    });
    progress.segmentStarted();
    progress.segmentDone(10);
    expect(progress.snapshot().percent).toBe(100);
  });
});
