import { describe, expect, it } from 'vitest';
import { concept, topic } from '@/test/outlines';
import { dropToMove } from './dropToMove';

const outline = [
  topic('t1', concept('a'), concept('b'), concept('c')),
  topic('t2', concept('d')),
  topic('t3'),
];

const asTopic = (id: string) => ({ type: 'topic' as const, id });
const asConcept = (id: string) => ({ type: 'concept' as const, id });

describe('dropToMove', () => {
  it('moves a concept to the place of another one of the same topic', () => {
    expect(dropToMove(outline, asConcept('a'), asConcept('c'))).toEqual({
      type: 'concept',
      conceptId: 'a',
      topicId: 't1',
      index: 2,
    });
    expect(dropToMove(outline, asConcept('c'), asConcept('a'))).toMatchObject({ index: 0 });
  });

  it('moves a concept before a concept of another topic', () => {
    expect(dropToMove(outline, asConcept('b'), asConcept('d'))).toEqual({
      type: 'concept',
      conceptId: 'b',
      topicId: 't2',
      index: 0,
    });
  });

  it('moves a concept to the end of the topic it is dropped on, also an empty one', () => {
    expect(dropToMove(outline, asConcept('a'), asTopic('t3'))).toMatchObject({
      topicId: 't3',
      index: 0,
    });
    expect(dropToMove(outline, asConcept('a'), asTopic('t2'))).toMatchObject({
      topicId: 't2',
      index: 1,
    });
    expect(dropToMove(outline, asConcept('a'), asTopic('t1'))).toMatchObject({
      topicId: 't1',
      index: 2,
    });
    expect(dropToMove(outline, asConcept('c'), asTopic('t1'))).toBeNull();
  });

  it('moves a topic to the place of the topic it is dropped on, or of the topic of a concept', () => {
    expect(dropToMove(outline, asTopic('t1'), asTopic('t3'))).toEqual({
      type: 'topic',
      topicId: 't1',
      index: 2,
    });
    expect(dropToMove(outline, asTopic('t3'), asConcept('a'))).toMatchObject({ index: 0 });
  });

  it('does nothing when dropped outside, on itself or on an unknown item', () => {
    expect(dropToMove(outline, asConcept('a'), null)).toBeNull();
    expect(dropToMove(outline, asConcept('a'), asConcept('a'))).toBeNull();
    expect(dropToMove(outline, asTopic('t1'), asTopic('t1'))).toBeNull();
    expect(dropToMove(outline, asTopic('t1'), asConcept('a'))).toBeNull();
    expect(dropToMove(outline, asConcept('x'), asConcept('a'))).toBeNull();
    expect(dropToMove(outline, asConcept('a'), asConcept('x'))).toBeNull();
    expect(dropToMove(outline, asTopic('x'), asTopic('t1'))).toBeNull();
  });
});
