import { describe, expect, it } from 'vitest';
import { concept, topic } from '@/test/outlines';
import { canAddConcept, canAddTopic, measure, outlineProblem, titleError } from './validation';

function concepts(count: number) {
  return Array.from({ length: count }, (_, index) => concept(`c${index}`));
}

describe('validation', () => {
  it('asks for a title of 1 to 150 characters without surrounding spaces', () => {
    expect(titleError('   ')).toBe('Escribe un título.');
    expect(titleError('x'.repeat(151))).toBe('Usa máximo 150 caracteres.');
    expect(titleError(` ${'x'.repeat(150)} `)).toBeUndefined();
  });

  it('measures the texts and what is listened to', () => {
    const size = measure([
      topic('t1', concept('a', 'SQL', 'ese cu ele'), concept('b', 'Hola')),
      topic('t2'),
    ]);

    expect(size).toEqual({
      topics: 2,
      concepts: 2,
      textCharacters: 7,
      listenedCharacters: 14,
      hasSpokenText: true,
    });
    expect(measure([topic('t', concept('a', 'Hola', '  '))]).hasSpokenText).toBe(false);
  });

  it('accepts an empty or valid outline', () => {
    expect(outlineProblem([])).toBeNull();
    expect(outlineProblem([topic('t', concept('a', 'Hola'))])).toBeNull();
  });

  it('rejects empty or too long titles', () => {
    expect(outlineProblem([{ ...topic('t'), title: ' ' }])).toBe('invalid-title');
    expect(outlineProblem([topic('t', { ...concept('a'), title: 'x'.repeat(151) })])).toBe(
      'invalid-title',
    );
  });

  it('rejects more than 200.000 characters of text or of what is listened to', () => {
    expect(outlineProblem([topic('t', concept('a', 'x'.repeat(200_001), 'corto'))])).toBe(
      'too-long',
    );
    expect(outlineProblem([topic('t', concept('a', 'corto', 'x'.repeat(200_001)))])).toBe(
      'too-long',
    );
    expect(outlineProblem([topic('t', concept('a', 'x'.repeat(200_000)))])).toBeNull();
  });

  it('rejects more than 5.000 concepts or 500 topics', () => {
    expect(outlineProblem([topic('t', ...concepts(5_001))])).toBe('too-many-concepts');
    const topics = Array.from({ length: 501 }, (_, index) => topic(`t${index}`));
    expect(outlineProblem(topics)).toBe('too-many-topics');
  });

  it('stops adding at the limits', () => {
    const full = measure([topic('t', ...concepts(5_000))]);
    expect(canAddConcept(full)).toBe(false);
    expect(canAddTopic(full)).toBe(true);
    expect(canAddTopic(measure(Array.from({ length: 500 }, (_, i) => topic(`t${i}`))))).toBe(false);
  });
});
