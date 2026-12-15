import { describe, expect, it } from 'vitest';
import { omittedSummary } from './omittedSummary';

describe('omittedSummary', () => {
  it('says nothing when everything could be kept', () => {
    expect(omittedSummary([])).toBeNull();
    expect(omittedSummary([{ kind: 'IMAGE', count: 0 }])).toBeNull();
  });

  it('uses the singular for a single element', () => {
    expect(omittedSummary([{ kind: 'CODE_BLOCK', count: 1 }])).toBe(
      'No incluimos 1 bloque de código porque no se puede escuchar.',
    );
  });

  it('joins several kinds with commas and "y"', () => {
    expect(
      omittedSummary([
        { kind: 'CODE_BLOCK', count: 2 },
        { kind: 'IMAGE', count: 1 },
      ]),
    ).toBe('No incluimos 2 bloques de código y 1 imagen porque no se pueden escuchar.');
    expect(
      omittedSummary([
        { kind: 'TABLE', count: 3 },
        { kind: 'HTML', count: 1 },
        { kind: 'IMAGE', count: 2 },
      ]),
    ).toBe('No incluimos 3 tablas, 1 fragmento de HTML y 2 imágenes porque no se pueden escuchar.');
  });
});
