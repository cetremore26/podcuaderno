import { describe, expect, it } from 'vitest';
import {
  chunkText,
  MAX_CHUNK,
  prepareSupertonicText,
  preprocessText,
  textToIds,
} from './supertonicText';

describe('preprocessText', () => {
  it('decomposes accents, cleans symbols and wraps the text in language tags', () => {
    const text = preprocessText('¿Qué  pasó —dijo— con el «test» 😀 ?', 'es');
    expect(text.startsWith('<es>')).toBe(true);
    expect(text.endsWith('</es>')).toBe(true);
    expect(text).toContain('Qu');
    expect(text).not.toContain('😀');
    expect(text).toContain('-dijo-');
    expect(text).toMatch(/\?<\/es>$/);
  });

  it('adds a final period when the text has no closing punctuation', () => {
    expect(preprocessText('Hola', 'es')).toBe('<es>Hola.</es>');
    expect(preprocessText('Hola!', 'es')).toBe('<es>Hola!</es>');
  });

  it('joins doubled quotes and the spaces before punctuation', () => {
    expect(preprocessText('Dijo ""sí"" y \'\'no\'\' , luego ; fin :', 'es')).toBe(
      `<es>Dijo "si\u0301" y'no', luego; fin:</es>`,
    );
    expect(preprocessText('a_b [c] | d/e #f ← g → h © \\ “y” ‘z’ `w` !', 'es')).toBe(
      `<es>a b c d e f g h "y"'z'w'!</es>`,
    );
  });
});

describe('textToIds', () => {
  it('maps each UTF-16 unit through the indexer, -1 when out of range', () => {
    const indexer = Array.from({ length: 128 }, (_, code) => code + 1000);
    expect(Array.from(textToIds('a\u0301', indexer))).toEqual([1097n, -1n]);
  });
});

describe('chunkText', () => {
  it('keeps every chunk under the limit and does not cut after an abbreviation', () => {
    const text = 'La Dra. Pérez llegó tarde. El Sr. Gómez esperaba, etc. y siguió. Fin.';
    expect(chunkText(text, 40)).toEqual([
      'La Dra. Pérez llegó tarde.',
      'El Sr. Gómez esperaba, etc. y siguió.',
      'Fin.',
    ]);
  });

  it('splits paragraphs apart and leaves an abbreviation at the very end in its chunk', () => {
    expect(chunkText('Uno.\n\n  \n\nDos y etc.')).toEqual(['Uno.', 'Dos y etc.']);
    expect(chunkText('   ')).toEqual([]);
  });

  it('splits a long text into chunks of at most 300 characters', () => {
    const sentence = 'Las tablas se relacionan mediante llaves foráneas que apuntan a otra tabla.';
    const text = Array.from({ length: 12 }, () => sentence).join(' ');
    const chunks = chunkText(text);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.join(' ')).toBe(text);
    for (const chunk of chunks) expect(chunk.length).toBeLessThanOrEqual(MAX_CHUNK);
  });

  it('keeps a single sentence longer than the limit whole, as the example does', () => {
    const long = `${'palabra '.repeat(50).trim()}.`;
    expect(chunkText(long)).toEqual([long]);
  });
});

describe('prepareSupertonicText', () => {
  it('normalizes, chunks and tags the text to listen to', () => {
    expect(prepareSupertonicText('El SQL nació en 1974.')).toEqual([
      '<es>El ese cu ele nacio\u0301 en mil novecientos setenta y cuatro.</es>',
    ]);
  });
});
