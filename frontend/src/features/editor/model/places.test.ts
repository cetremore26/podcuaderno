import { describe, expect, it } from 'vitest';
import { concept, shape, topic } from '@/test/outlines';
import { applyMove } from './dropToMove';
import { conceptPlace, topicPlace } from './places';

const outline = [topic('t1', concept('a'), concept('b')), topic('t2')];

describe('places', () => {
  it('says where a concept is and where else it can go', () => {
    expect(conceptPlace(outline, 'a')).toMatchObject({
      topicId: 't1',
      index: 0,
      isFirst: true,
      isLast: false,
      next: { id: 'b' },
      otherTopics: [{ id: 't2', title: 'Tema t2' }],
    });
    expect(conceptPlace(outline, 'b')).toMatchObject({
      isFirst: false,
      isLast: true,
      next: null,
    });
    expect(conceptPlace(outline, 'x')).toBeNull();
  });

  it('says where a topic is', () => {
    expect(topicPlace(outline, 't1')).toMatchObject({ index: 0, isFirst: true, isLast: false });
    expect(topicPlace(outline, 't2')).toMatchObject({ index: 1, isFirst: false, isLast: true });
    expect(topicPlace(outline, 'x')).toBeNull();
  });

  it('applies the moves of a drop', () => {
    expect(shape(applyMove(outline, { type: 'topic', topicId: 't2', index: 0 }))).toBe(
      't2: | t1: a b',
    );
    expect(
      shape(applyMove(outline, { type: 'concept', conceptId: 'a', topicId: 't2', index: 0 })),
    ).toBe('t1: b | t2: a');
  });
});
