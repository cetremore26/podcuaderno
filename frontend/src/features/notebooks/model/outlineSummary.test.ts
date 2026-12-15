import { describe, expect, it } from 'vitest';
import { formatOutlineSummary } from './outlineSummary';

describe('formatOutlineSummary', () => {
  it('counts topics, concepts and characters', () => {
    expect(formatOutlineSummary(3, 5, 214)).toBe('3 temas · 5 conceptos · 214 caracteres');
  });

  it('uses the singular for one and groups thousands with a dot', () => {
    expect(formatOutlineSummary(1, 1, 1)).toBe('1 tema · 1 concepto · 1 carácter');
    expect(formatOutlineSummary(0, 5000, 200_000)).toBe(
      '0 temas · 5.000 conceptos · 200.000 caracteres',
    );
  });
});
