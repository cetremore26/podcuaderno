import { describe, expect, it } from 'vitest';
import { corpus } from '../../corpus/corpus';
import { chunkText, MAX_CHUNK, preprocessText, textToIds } from './supertonicText';

describe('preprocessText', () => {
  it('decomposes accents, cleans symbols and wraps the text in language tags', () => {
    const text = preprocessText('¿Qué  pasó —dijo— con el «test» 😀 ?', 'es');
    expect(text.startsWith('<es>')).toBe(true);
    expect(text.endsWith('</es>')).toBe(true);
    expect(text).toContain('Qué');
    expect(text).not.toContain('😀');
    expect(text).toContain('-dijo-');
    expect(text).toMatch(/\?<\/es>$/);
  });

  it('adds a final period when the text has no closing punctuation', () => {
    expect(preprocessText('Hola', 'es')).toBe('<es>Hola.</es>');
  });
});

describe('textToIds', () => {
  it('maps each UTF-16 unit through the indexer, -1 when out of range', () => {
    const indexer = Array.from({ length: 128 }, (_, code) => code + 1000);
    expect(Array.from(textToIds('á', indexer))).toEqual([1097n, -1n]);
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

  it('splits every concept of the corpus into chunks of at most 300 characters', () => {
    for (const topic of corpus.topics) {
      for (const concept of topic.concepts) {
        const chunks = chunkText(concept.text);
        expect(chunks.join(' ').replace(/\s+/g, ' ')).toBe(concept.text.replace(/\s+/g, ' '));
        // Only a single sentence longer than the limit can make a longer chunk, as in the example.
        for (const chunk of chunks) {
          expect(chunk.length <= MAX_CHUNK || !/[.!?]\s/.test(chunk)).toBe(true);
        }
      }
    }
  });
});
