import { describe, expect, it } from 'vitest';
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
