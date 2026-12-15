import { describe, expect, it } from 'vitest';
import { toNewNotebook } from './toNewNotebook';
import type { ImportPreview } from './types';

const preview: ImportPreview = {
  suggestedTitle: 'Apuntes bases de datos',
  structure: 'HEADINGS',
  topicCount: 2,
  conceptCount: 1,
  characterCount: 33,
  omitted: [{ kind: 'CODE_BLOCK', count: 1 }],
  topics: [
    {
      title: 'Modelo relacional',
      concepts: [{ title: 'Tablas', text: 'Una tabla tiene filas y columnas.' }],
    },
    { title: 'Normalización', concepts: [] },
  ],
};

describe('toNewNotebook', () => {
  it('keeps the detected topics and concepts and uses the edited title', () => {
    expect(toNewNotebook(preview, 'Bases de datos')).toEqual({
      title: 'Bases de datos',
      topics: [
        {
          title: 'Modelo relacional',
          concepts: [{ title: 'Tablas', text: 'Una tabla tiene filas y columnas.' }],
        },
        { title: 'Normalización', concepts: [] },
      ],
    });
  });
});
