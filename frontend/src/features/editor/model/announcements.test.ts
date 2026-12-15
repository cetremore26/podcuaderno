import { describe, expect, it } from 'vitest';
import { concept, topic } from '@/test/outlines';
import { dropped, movedOver, pickedUp } from './announcements';

const outline = [
  {
    ...topic('t1', { ...concept('a'), title: 'Tablas' }, { ...concept('b'), title: 'Llaves' }),
    title: 'Modelo relacional',
  },
  { ...topic('t2', { ...concept('c'), title: '  ' }), title: 'Normalización' },
];

const asTopic = (id: string) => ({ type: 'topic' as const, id });
const asConcept = (id: string) => ({ type: 'concept' as const, id });

describe('drag announcements', () => {
  it('says what was picked up', () => {
    expect(pickedUp(outline, asConcept('a'))).toBe('Tomaste «Tablas».');
    expect(pickedUp(outline, asConcept('c'))).toBe('Tomaste «(sin título)».');
    expect(pickedUp(outline, asTopic('t2'))).toBe('Tomaste «Normalización».');
  });

  it('says where a concept would go', () => {
    expect(movedOver(outline, asConcept('a'), asConcept('b'))).toBe(
      '«Tablas» está en la posición 2 de 2 en «Modelo relacional».',
    );
    expect(movedOver(outline, asConcept('a'), asConcept('c'))).toBe(
      '«Tablas» está en la posición 1 de 2 en «Normalización».',
    );
    expect(movedOver(outline, asConcept('a'), asConcept('a'))).toBe(
      '«Tablas» está en la posición 1 de 2 en «Modelo relacional».',
    );
    expect(movedOver(outline, asConcept('a'), null)).toBe('«Tablas» no está sobre ningún lugar.');
    expect(movedOver(outline, asConcept('x'), asConcept('a'))).toBe(
      '«(sin título)» no está sobre ningún lugar.',
    );
  });

  it('says where a topic would go', () => {
    expect(movedOver(outline, asTopic('t1'), asTopic('t2'))).toBe(
      '«Modelo relacional» está en la posición 2 de 2.',
    );
    expect(movedOver(outline, asTopic('t1'), asTopic('t1'))).toBe(
      '«Modelo relacional» está en la posición 1 de 2.',
    );
  });

  it('says where it was dropped', () => {
    expect(dropped(outline, asConcept('a'), asConcept('c'))).toBe(
      'Soltaste «Tablas» en «Normalización», posición 1.',
    );
    expect(dropped(outline, asTopic('t2'), asTopic('t1'))).toBe(
      'Soltaste «Normalización» en la posición 1.',
    );
    expect(dropped(outline, asTopic('t2'), null)).toBe(
      'Soltaste «Normalización» fuera de la lista. No se movió.',
    );
  });
});
