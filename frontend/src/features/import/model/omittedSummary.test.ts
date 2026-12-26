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
    ).toBe(
      'No incluimos 3 tablas, 1 fragmento de HTML y 2 imágenes porque no se pueden escuchar. Si una tabla tiene algo importante, escríbelo en el editor.',
    );
  });

  it('names the elements of Word that cannot be listened to', () => {
    expect(
      omittedSummary([
        { kind: 'TEXT_BOX', count: 2 },
        { kind: 'EQUATION', count: 1 },
        { kind: 'FOOTNOTE', count: 3 },
        { kind: 'TABLE_OF_CONTENTS', count: 1 },
      ]),
    ).toBe(
      'No incluimos 2 cuadros de texto, 1 fórmula, 3 notas al pie y 1 índice porque no se pueden escuchar.',
    );
    expect(omittedSummary([{ kind: 'TABLE', count: 1 }])).toBe(
      'No incluimos 1 tabla porque no se puede escuchar. Si una tabla tiene algo importante, escríbelo en el editor.',
    );
  });

  it('still counts a kind it does not know yet', () => {
    expect(omittedSummary([{ kind: 'CHART' as unknown as 'IMAGE', count: 2 }])).toBe(
      'No incluimos 2 elementos porque no se pueden escuchar.',
    );
  });
});
