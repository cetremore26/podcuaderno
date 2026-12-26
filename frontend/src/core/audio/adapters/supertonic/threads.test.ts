import { describe, expect, it } from 'vitest';
import { availableThreads } from './threads';

describe('availableThreads', () => {
  it('uses up to 4 threads only when the page is cross-origin isolated', () => {
    expect(availableThreads(false, 8)).toBe(1);
    expect(availableThreads(true, 8)).toBe(4);
    expect(availableThreads(true, 2)).toBe(2);
    expect(availableThreads(true, 0)).toBe(1);
    expect(availableThreads()).toBeGreaterThanOrEqual(1);
  });
});
