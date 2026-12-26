import { describe, expect, it } from 'vitest';
import { buildSpeechScript, TITLE_PAUSE_SECONDS } from './speechScript';
import type { ConceptForSpeech, NotebookForSpeech } from './types';

function concept(id: string, title: string, text: string, spokenText: string | null = null) {
  return { id, title, text, spokenText } satisfies ConceptForSpeech;
}

const notebook: NotebookForSpeech = {
  id: 'n1',
  title: 'Bases de datos',
  topics: [
    {
      id: 't1',
      title: 'Modelo relacional',
      concepts: [
        concept('c1', 'Tablas', 'Una tabla guarda filas.'),
        concept('c2', '¿Qué es SQL?', 'SQL consulta tablas.', '  Ese cu ele consulta tablas. '),
        concept('c3', 'Vacío', '   '),
      ],
    },
    { id: 't2', title: 'Sin texto', concepts: [concept('c4', 'Pendiente', '')] },
    { id: 't3', title: 'Normalización: formas', concepts: [] },
    { id: 't4', title: 'Índices', concepts: [concept('c5', 'Árbol B', 'Ordena llaves.')] },
  ],
};

describe('buildSpeechScript', () => {
  const script = buildSpeechScript(notebook);

  it('announces each topic without a number and reads each concept after its title', () => {
    expect(script.notebookId).toBe('n1');
    expect(script.segments.map((segment) => segment.parts)).toEqual([
      [{ kind: 'text', text: 'Tema: Modelo relacional.' }],
      [
        { kind: 'text', text: 'Tablas.' },
        { kind: 'silence', seconds: TITLE_PAUSE_SECONDS },
        { kind: 'text', text: 'Una tabla guarda filas.' },
      ],
      [
        { kind: 'text', text: '¿Qué es SQL?' },
        { kind: 'silence', seconds: 0.6 },
        { kind: 'text', text: 'Ese cu ele consulta tablas.' },
      ],
      [{ kind: 'text', text: 'Tema: Índices.' }],
      [
        { kind: 'text', text: 'Árbol B.' },
        { kind: 'silence', seconds: 0.6 },
        { kind: 'text', text: 'Ordena llaves.' },
      ],
    ]);
  });

  it('keeps the ids of each segment to show the state of each concept', () => {
    expect(
      script.segments.map((segment) => [segment.kind, segment.topicId, segment.title]),
    ).toEqual([
      ['topic', 't1', 'Modelo relacional'],
      ['concept', 't1', 'Tablas'],
      ['concept', 't1', '¿Qué es SQL?'],
      ['topic', 't4', 'Índices'],
      ['concept', 't4', 'Árbol B'],
    ]);
    expect(
      script.segments.flatMap((segment) => (segment.kind === 'concept' ? [segment.conceptId] : [])),
    ).toEqual(['c1', 'c2', 'c5']);
  });

  it('skips concepts with nothing to listen to and topics left without concepts', () => {
    expect(script.skipped).toEqual([
      { topicId: 't1', conceptId: 'c3', title: 'Vacío' },
      { topicId: 't2', conceptId: 'c4', title: 'Pendiente' },
    ]);
  });

  it('counts the characters the voice reads in each segment', () => {
    expect(script.segments.map((segment) => segment.characters)).toEqual([
      'Tema: Modelo relacional.'.length,
      'Tablas.'.length + 'Una tabla guarda filas.'.length,
      '¿Qué es SQL?'.length + 'Ese cu ele consulta tablas.'.length,
      'Tema: Índices.'.length,
      'Árbol B.'.length + 'Ordena llaves.'.length,
    ]);
  });

  it('does not add a period to a title that already ends a sentence', () => {
    const { segments } = buildSpeechScript({
      id: 'n2',
      title: 'x',
      topics: [{ id: 't', title: 'Repaso: ', concepts: [concept('c', 'Fin!', 'Hola')] }],
    });
    expect(segments[0].parts).toEqual([{ kind: 'text', text: 'Tema: Repaso:' }]);
    expect(segments[1].parts[0]).toEqual({ kind: 'text', text: 'Fin!' });
  });
});
