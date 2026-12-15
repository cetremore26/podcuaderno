import { describe, expect, it } from 'vitest';
import { deleteTopicMessage, formatCharacters, formatEditorSummary } from './summary';

describe('editor texts', () => {
  it('counts topics, concepts and characters against the limit', () => {
    const size = {
      topics: 1,
      concepts: 5_000,
      textCharacters: 12_345,
      listenedCharacters: 0,
      hasSpokenText: false,
    };

    expect(formatEditorSummary(size)).toBe(
      '1 tema · 5.000 conceptos · 12.345 de 200.000 caracteres',
    );
    expect(formatEditorSummary({ ...size, listenedCharacters: 12_400, hasSpokenText: true })).toBe(
      '1 tema · 5.000 conceptos · 12.345 de 200.000 caracteres · Para escuchar: 12.400 de 200.000',
    );
    expect(formatCharacters(1)).toBe('1 carácter');
    expect(formatCharacters(1_834)).toBe('1.834 caracteres');
  });

  it('says what deleting a topic deletes', () => {
    expect(deleteTopicMessage(0)).toBe('No tiene conceptos. No se puede deshacer.');
    expect(deleteTopicMessage(1)).toBe('Se borra su concepto con su texto. No se puede deshacer.');
    expect(deleteTopicMessage(3)).toBe(
      'Se borran sus 3 conceptos con su texto. No se puede deshacer.',
    );
  });
});
