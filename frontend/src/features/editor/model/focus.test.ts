import { describe, expect, it } from 'vitest';
import { concept, topic } from '@/test/outlines';
import { focusAfterDeletingConcept, focusAfterDeletingTopic } from './focus';

const outline = [topic('t1', concept('a'), concept('b')), topic('t2', concept('c')), topic('t3')];

describe('focus after deleting', () => {
  it('moves to the next concept, the previous one or the "Agregar concepto" button', () => {
    expect(focusAfterDeletingConcept(outline, 'a')).toBe('concept-b-toggle');
    expect(focusAfterDeletingConcept(outline, 'b')).toBe('concept-a-toggle');
    expect(focusAfterDeletingConcept(outline, 'c')).toBe('topic-t2-add-concept');
    expect(focusAfterDeletingConcept(outline, 'missing')).toBe('editor-add-topic');
  });

  it('moves to the next topic, the previous one or the "Agregar tema" button', () => {
    expect(focusAfterDeletingTopic(outline, 't1')).toBe('topic-t2-heading');
    expect(focusAfterDeletingTopic(outline, 't3')).toBe('topic-t2-heading');
    expect(focusAfterDeletingTopic([topic('t1')], 't1')).toBe('editor-add-topic');
    expect(focusAfterDeletingTopic(outline, 'missing')).toBe('editor-add-topic');
  });
});
