import { describe, expect, it } from 'vitest';
import {
  addConcept,
  addTopic,
  canSplitAt,
  deleteConcept,
  deleteTopic,
  editConcept,
  findConcept,
  mergeWithNext,
  moveConcept,
  moveTopic,
  nextConcept,
  renameTopic,
  setSpokenText,
  splitConcept,
} from './operations';
import { concept, shape, topic } from '@/test/outlines';
import type { Outline } from './types';

const outline: Outline = [
  topic('t1', concept('a', 'Una tabla.'), concept('b', 'Llaves.'), concept('c')),
  topic('t2', concept('d', 'Forma normal.')),
  topic('t3'),
];

describe('editing operations', () => {
  it('adds topics and concepts at the end with the untitled titles', () => {
    const withTopic = addTopic(outline, 't4');
    expect(shape(withTopic)).toBe('t1: a b c | t2: d | t3: | t4:');
    expect(withTopic[3].title).toBe('Tema sin título');

    const withConcept = addConcept(outline, 't3', 'e');
    expect(shape(withConcept)).toBe('t1: a b c | t2: d | t3: e');
    expect(withConcept[2].concepts[0]).toEqual({
      id: 'e',
      title: 'Concepto sin título',
      text: '',
      spokenText: null,
    });
    expect(addConcept(outline, 'missing', 'e')).toBe(outline);
  });

  it('renames and deletes topics', () => {
    expect(renameTopic(outline, 't2', 'Normalización')[1].title).toBe('Normalización');
    expect(renameTopic(outline, 'missing', 'x')).toBe(outline);
    expect(shape(deleteTopic(outline, 't1'))).toBe('t2: d | t3:');
    expect(deleteTopic(outline, 'missing')).toBe(outline);
  });

  it('edits, sets the text to listen to and deletes concepts', () => {
    const edited = editConcept(outline, 'b', { title: 'Llaves primarias', text: 'PK' });
    expect(findConcept(edited, 'b')?.concept).toMatchObject({
      title: 'Llaves primarias',
      text: 'PK',
    });
    expect(findConcept(setSpokenText(outline, 'b', 'pe ka'), 'b')?.concept.spokenText).toBe(
      'pe ka',
    );
    expect(shape(deleteConcept(outline, 'b'))).toBe('t1: a c | t2: d | t3:');
    expect(editConcept(outline, 'missing', { text: 'x' })).toBe(outline);
    expect(deleteConcept(outline, 'missing')).toBe(outline);
    expect(findConcept(outline, 'missing')).toBeNull();
  });

  it('moves a topic to its new index', () => {
    expect(shape(moveTopic(outline, 't3', 0))).toBe('t3: | t1: a b c | t2: d');
    expect(shape(moveTopic(outline, 't1', 9))).toBe('t2: d | t3: | t1: a b c');
    expect(moveTopic(outline, 't1', 0)).toBe(outline);
    expect(moveTopic(outline, 'missing', 0)).toBe(outline);
  });

  it('moves a concept inside its topic', () => {
    expect(shape(moveConcept(outline, 'c', 't1', 0))).toBe('t1: c a b | t2: d | t3:');
    expect(shape(moveConcept(outline, 'a', 't1', 1))).toBe('t1: b a c | t2: d | t3:');
    expect(moveConcept(outline, 'a', 't1', 0)).toBe(outline);
  });

  it('moves a concept to another topic, also an empty one', () => {
    expect(shape(moveConcept(outline, 'b', 't2', 0))).toBe('t1: a c | t2: b d | t3:');
    expect(shape(moveConcept(outline, 'b', 't2', 5))).toBe('t1: a c | t2: d b | t3:');
    expect(shape(moveConcept(outline, 'd', 't3', 0))).toBe('t1: a b c | t2: | t3: d');
    expect(moveConcept(outline, 'missing', 't2', 0)).toBe(outline);
    expect(moveConcept(outline, 'a', 'missing', 0)).toBe(outline);
  });

  it('merges a concept with the next one, joining the texts with a blank line', () => {
    const merged = mergeWithNext(outline, 'a');

    expect(shape(merged)).toBe('t1: a c | t2: d | t3:');
    expect(merged[0].concepts[0]).toEqual({
      id: 'a',
      title: 'Título a',
      text: 'Una tabla.\n\nLlaves.',
      spokenText: null,
    });
    expect(nextConcept(outline, 'a')?.id).toBe('b');
  });

  it('merges without a separator when one of the texts is empty', () => {
    expect(mergeWithNext(outline, 'b')[0].concepts[1].text).toBe('Llaves.');
  });

  it('merges what is listened to when either concept has a text to listen to', () => {
    const one = [
      topic('t', concept('a', 'SQL usa tablas.', ' ese cu ele '), concept('b', 'Y llaves.')),
    ];
    const both = [topic('t', concept('a', 'SQL.', 'ese cu ele'), concept('b', 'PK.', 'pe ka'))];
    const blank = [topic('t', concept('a', 'A.', '  '), concept('b', 'B.'))];

    expect(mergeWithNext(one, 'a')[0].concepts[0].spokenText).toBe('ese cu ele\n\nY llaves.');
    expect(mergeWithNext(both, 'a')[0].concepts[0].spokenText).toBe('ese cu ele\n\npe ka');
    expect(mergeWithNext(blank, 'a')[0].concepts[0].spokenText).toBeNull();
  });

  it('cannot merge the last concept of a topic', () => {
    expect(mergeWithNext(outline, 'c')).toBe(outline);
    expect(mergeWithNext(outline, 'd')).toBe(outline);
    expect(mergeWithNext(outline, 'missing')).toBe(outline);
    expect(nextConcept(outline, 'c')).toBeNull();
  });

  it('splits a concept at the cursor into a new concept right below', () => {
    const notes = [
      topic('t', concept('a', 'Una tabla tiene filas.  Las tablas se relacionan.', 'audio')),
    ];

    const split = splitConcept(notes, 'a', 22, 'Las tablas se relacionan', 'n');

    expect(shape(split)).toBe('t: a n');
    expect(split[0].concepts[0]).toMatchObject({
      text: 'Una tabla tiene filas.',
      spokenText: 'audio',
    });
    expect(split[0].concepts[1]).toEqual({
      id: 'n',
      title: 'Las tablas se relacionan',
      text: 'Las tablas se relacionan.',
      spokenText: null,
    });
  });

  it('only splits inside the text and never between the halves of an emoji', () => {
    const text = 'Hola 😀 mundo';
    const insideEmoji = text.indexOf('😀') + 1;

    expect(canSplitAt(text, 0)).toBe(false);
    expect(canSplitAt(text, text.length)).toBe(false);
    expect(canSplitAt(text, insideEmoji)).toBe(false);
    expect(canSplitAt(text, insideEmoji + 1)).toBe(true);
    const notes = [topic('t', concept('a', text))];
    expect(splitConcept(notes, 'a', 0, 'x', 'n')).toBe(notes);
    expect(splitConcept(notes, 'a', insideEmoji, 'x', 'n')).toBe(notes);
    expect(splitConcept(notes, 'missing', 2, 'x', 'n')).toBe(notes);
  });

  it('never changes its input', () => {
    const before = JSON.stringify(outline);
    addTopic(outline, 'x');
    addConcept(outline, 't1', 'x');
    moveConcept(outline, 'a', 't2', 0);
    mergeWithNext(outline, 'a');
    splitConcept(outline, 'a', 3, 'x', 'y');
    deleteConcept(outline, 'a');
    moveTopic(outline, 't3', 0);
    expect(JSON.stringify(outline)).toBe(before);
  });
});
