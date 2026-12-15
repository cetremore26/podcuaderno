import { describe, expect, it } from 'vitest';
import { formatDate } from './formatDate';

describe('account model', () => {
  it('writes dates in Spanish of Colombia', () => {
    expect(formatDate('2026-12-14T15:00:00Z')).toBe('14 de diciembre de 2026');
  });
});
