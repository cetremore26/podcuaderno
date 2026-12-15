import { describe, expect, it } from 'vitest';
import { concept, topic } from '@/test/outlines';
import { firstWords, fitTitle } from './firstWords';
import { newId } from './newId';
import { normalizeOutline, sameContent } from './sameContent';
import { normalizeSpokenText, textToListen } from './textToListen';

describe('textToListen', () => {
  it('listens to the text to listen to when there is one, and to the text otherwise', () => {
    expect(textToListen({ text: 'SQL', spokenText: 'ese cu ele' })).toBe('ese cu ele');
    expect(textToListen({ text: 'SQL', spokenText: '   ' })).toBe('SQL');
    expect(textToListen({ text: 'SQL', spokenText: null })).toBe('SQL');
    expect(normalizeSpokenText('  pe ka ')).toBe('pe ka');
    expect(normalizeSpokenText('')).toBeNull();
  });
});

describe('firstWords', () => {
  it('proposes the first six words without the closing punctuation (HU-09)', () => {
    expect(firstWords('  Las tablas se relacionan por llaves foráneas entre sí.', 6, 'x')).toBe(
      'Las tablas se relacionan por llaves',
    );
    expect(firstWords('Llaves primarias...', 6, 'x')).toBe('Llaves primarias');
    expect(firstWords(' \n ', 6, 'Concepto sin título')).toBe('Concepto sin título');
    expect(firstWords('...', 6, 'Concepto sin título')).toBe('Concepto sin título');
  });

  it('cuts a title longer than 150 characters at a word, with an ellipsis', () => {
    const long = fitTitle(`${'palabra '.repeat(30)}`, 'x');
    expect(long.length).toBeLessThanOrEqual(150);
    expect(long.endsWith('palabra…')).toBe(true);

    const oneWord = fitTitle('x'.repeat(148) + '😀😀', 'x');
    expect(oneWord).toBe(`${'x'.repeat(148)}…`);
    expect(fitTitle('a\nb', 'x')).toBe('a b');
  });
});

describe('sameContent', () => {
  const stored = [topic('t', concept('a', 'Texto', 'audio'))];

  it('compares as the server stores: trimmed titles and blank texts to listen to as none', () => {
    const typed = [
      {
        ...topic('t', { ...concept('a', 'Texto', ' audio '), title: ' Título a ' }),
        title: 'Tema t ',
      },
    ];

    expect(sameContent(stored, typed)).toBe(true);
    expect(normalizeOutline(typed)).toEqual(stored);
    expect(sameContent([topic('t', concept('a', 'x', ' '))], [topic('t', concept('a', 'x'))])).toBe(
      true,
    );
  });

  it('notices any change of id, order, title, text or text to listen to', () => {
    expect(sameContent(stored, [topic('t', concept('a', 'Texto'))])).toBe(false);
    expect(sameContent(stored, [topic('t', concept('a', 'Texto 2', 'audio'))])).toBe(false);
    expect(sameContent(stored, [topic('u', concept('a', 'Texto', 'audio'))])).toBe(false);
    expect(sameContent(stored, [topic('t')])).toBe(false);
    expect(sameContent(stored, [])).toBe(false);
    expect(sameContent(stored, [{ ...stored[0], title: 'Otro' }])).toBe(false);
  });
});

describe('newId', () => {
  it('generates version 4 UUIDs, also without crypto.randomUUID', () => {
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    expect(newId()).toMatch(uuid);

    const randomUUID = crypto.randomUUID;
    Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true });
    try {
      expect(newId()).toMatch(uuid);
      expect(newId()).not.toBe(newId());
    } finally {
      Object.defineProperty(crypto, 'randomUUID', { value: randomUUID, configurable: true });
    }
  });
});
