import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  characterCount,
  cleanText,
  conceptCount,
  firstConcepts,
  parseNotebook,
} from './notebook';

const markdown = readFileSync(new URL('../../corpus/cuaderno-20000.md', import.meta.url), 'utf8');
const corpus = parseNotebook(markdown);

describe('the 20 000-character corpus', () => {
  it('has exactly 20 000 characters of concept text', () => {
    expect(characterCount(corpus)).toBe(20_000);
  });

  it('has 10 topics of 6 concepts each', () => {
    expect(corpus.topics).toHaveLength(10);
    expect(corpus.topics.every((topic) => topic.concepts.length === 6)).toBe(true);
    expect(conceptCount(corpus)).toBe(60);
  });

  it('keeps every concept between 250 and 450 characters', () => {
    for (const concept of corpus.topics.flatMap((topic) => topic.concepts)) {
      expect(concept.text.length, concept.title).toBeGreaterThanOrEqual(250);
      expect(concept.text.length, concept.title).toBeLessThanOrEqual(450);
    }
  });

  it('includes the hard cases on purpose', () => {
    const text = corpus.topics.flatMap((t) => t.concepts.map((c) => c.text)).join('\n');
    for (const needle of ['ADN', 'PIB', 'SQL', 'HTTP', 'ONU', 'IVA', '1810', '20 de julio']) {
      expect(text).toContain(needle);
    }
    for (const needle of ['2.500.000', '3,5 %', '0,05', 'p. ej.', 'etc.', 'Dr.', 'km/h', '°C']) {
      expect(text).toContain(needle);
    }
    for (const needle of ['¿', '¡', '«', '(', '\n- ', 'software', 'machine learning', 'ñ']) {
      expect(text).toContain(needle);
    }
  });

  it('takes the first 10 concepts across the first 2 topics for the audiobook', () => {
    const subset = firstConcepts(corpus, 10);
    expect(subset.topics.map((topic) => topic.concepts.length)).toEqual([6, 4]);
    expect(subset.topics[0].title).toBe(corpus.topics[0].title);
  });
});

describe('cleanText', () => {
  it('normalizes to NFC, collapses spaces and keeps at most one blank line', () => {
    expect(cleanText('  á  b \r\n\r\n\r\n\r\nc  ')).toBe('á b\n\nc');
  });
});

describe('parseNotebook', () => {
  it('rejects a concept without a topic', () => {
    expect(() => parseNotebook('## Huérfano\ntexto')).toThrow();
  });
});
