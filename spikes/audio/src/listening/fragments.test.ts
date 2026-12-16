import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseFragments } from './fragments';

const markdown = readFileSync(new URL('../../corpus/muestras-mos.md', import.meta.url), 'utf8');

describe('parseFragments', () => {
  it('reads the 5 fixed fragments of plan §5.4, each about 15 to 25 s long', () => {
    const fragments = parseFragments(markdown);
    expect(fragments.map((fragment) => fragment.number)).toEqual([1, 2, 3, 4, 5]);
    for (const fragment of fragments) {
      // Piper reads about 13 to 16 characters per second in Spanish.
      expect(fragment.text.length).toBeGreaterThan(230);
      expect(fragment.text.length).toBeLessThan(380);
    }
    expect(fragments[1].text).toContain('3,5 %');
    expect(fragments[2].text).toMatch(/¿.+\?.+¡.+!/);
  });

  it('rejects a heading without a number', () => {
    expect(() => parseFragments('## Sin número\n\nTexto.')).toThrow(/Encabezado/);
  });
});
