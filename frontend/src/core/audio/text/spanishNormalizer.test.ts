import { describe, expect, it } from 'vitest';
import { numberToWords } from './numberToWords';
import { normalizeSpanish, romanToNumber } from './spanishNormalizer';

describe('numberToWords', () => {
  it.each([
    [0, 'cero'],
    [16, 'dieciséis'],
    [21, 'veintiuno'],
    [45, 'cuarenta y cinco'],
    [100, 'cien'],
    [101, 'ciento uno'],
    [1810, 'mil ochocientos diez'],
    [2024, 'dos mil veinticuatro'],
    [21_000, 'veintiún mil'],
    [1_000_000, 'un millón'],
    [2_500_000, 'dos millones quinientos mil'],
    [31_000_001, 'treinta y un millones uno'],
  ])('%i → %s', (value, words) => {
    expect(numberToWords(value)).toBe(words);
  });
});

describe('normalizeSpanish', () => {
  it('reads the hard cases of the corpus', () => {
    expect(normalizeSpanish('El 20 de julio de 1810.')).toBe(
      'El veinte de julio de mil ochocientos diez.',
    );
    expect(normalizeSpanish('Creció 3,5 % y luego 0,05.')).toBe(
      'Creció tres coma cinco por ciento y luego cero coma cero cinco.',
    );
    expect(normalizeSpanish('Unos 2.500.000 habitantes.')).toBe(
      'Unos dos millones quinientos mil habitantes.',
    );
    expect(normalizeSpanish('A 90 km/h y 25 °C, p. ej., con el Dr. Ruiz, etc.')).toBe(
      'A noventa kilómetros por hora y veinticinco grados Celsius, por ejemplo, con el doctor Ruiz, etcétera.',
    );
  });

  it('spells acronyms except the ones read as a word', () => {
    expect(normalizeSpanish('El ADN, el PIB y el SQL; la ONU y el IVA.')).toBe(
      'El a de ene, el pe i be y el ese cu ele; la ONU y el IVA.',
    );
  });

  it('separates letters and digits in formulas and reads the signs', () => {
    expect(normalizeSpanish('2 H2 + O2 → 2 H2O')).toBe('dos H dos más O dos → dos H dos O');
  });

  it('reads Roman numerals of kings and centuries instead of spelling them', () => {
    expect(normalizeSpanish('aunque todavía reconocía al rey Fernando VII.')).toBe(
      'aunque todavía reconocía al rey Fernando séptimo.',
    );
    expect(normalizeSpanish('Schleiden, Schwann y Virchow en el siglo XIX')).toBe(
      'Schleiden, Schwann y Virchow en el siglo diecinueve',
    );
    expect(normalizeSpanish('el capítulo 1 del título II')).toBe('el capítulo uno del título dos');
    expect(normalizeSpanish('Carlos I, Alfonso XIII y Juan Pablo II')).toBe(
      'Carlos primero, Alfonso trece y Juan Pablo segundo',
    );
  });

  it('leaves acronyms that only look like Roman numerals to the acronym rule', () => {
    expect(normalizeSpanish('La CIA y el VIH.')).toBe('La ce i a y el uve i hache.');
    expect(normalizeSpanish('El IVA')).toBe('El IVA');
  });

  it('leaves malformed Roman numerals and capitalized words that are not names', () => {
    expect(normalizeSpanish('el siglo IIII')).toBe('el siglo i i i i');
    expect(normalizeSpanish('Tema II')).toBe('Tema i i');
    expect(normalizeSpanish('Luis VX')).toBe('Luis uve equis');
  });

  it('expands titles, units and the signs between spaces', () => {
    expect(normalizeSpanish('La Dra. Gil y la Sra. Ríos; el Sr. Paz.')).toBe(
      'La doctora Gil y la señora Ríos; el señor Paz.',
    );
    expect(normalizeSpanish('Pesa 5 kg y recorre 3 km. Fin, etc.')).toBe(
      'Pesa cinco kilogramos y recorre tres kilómetros. Fin, etcétera.',
    );
    expect(normalizeSpanish('a = b')).toBe('a igual a b');
  });
});

describe('romanToNumber', () => {
  it('converts well-formed numerals and rejects the rest', () => {
    expect(romanToNumber('XIX')).toBe(19);
    expect(romanToNumber('XIV')).toBe(14);
    expect(romanToNumber('CCCXCIX')).toBe(399);
    expect(romanToNumber('IIII')).toBeNull();
    expect(romanToNumber('VX')).toBeNull();
  });
});

describe('normalizeSpanish fixes from the listening of the spike (ADR-0018)', () => {
  it('respells anglicisms and names before the acronym rule', () => {
    expect(normalizeSpanish('Usamos GIT y el feedback del equipo.')).toBe(
      'Usamos Guit y el fídbak del equipo.',
    );
    expect(normalizeSpanish('Lucía cumplió el deadline.')).toBe('Lucíya cumplió el dédlain.');
  });

  it('reads years as cardinal numbers, also in ranges', () => {
    expect(normalizeSpanish('Llegaron a la Luna en 1969.')).toBe(
      'Llegaron a la Luna en mil novecientos sesenta y nueve.',
    );
    expect(normalizeSpanish('Entre 1969-1972 y de 1939 – 1945.')).toBe(
      'Entre mil novecientos sesenta y nueve a mil novecientos setenta y dos y de mil novecientos treinta y nueve a mil novecientos cuarenta y cinco.',
    );
  });

  it('reads decimals with a comma or a point, and percentages', () => {
    expect(normalizeSpanish('La economía cayó un 4,2 %.')).toBe(
      'La economía cayó un cuatro coma dos por ciento.',
    );
    expect(normalizeSpanish('Subió 4.2% y pi vale 3,1416.')).toBe(
      'Subió cuatro coma dos por ciento y pi vale tres coma uno cuatro uno seis.',
    );
    expect(normalizeSpanish('La versión 2.1.3 en 2024.')).toBe(
      'La versión dos.uno.tres en dos mil veinticuatro.',
    );
  });

  it('reads the minus sign of negative numbers', () => {
    expect(normalizeSpanish('Bajó a -4,2 % y a −3 (−1).')).toBe(
      'Bajó a menos cuatro coma dos por ciento y a menos tres (menos uno).',
    );
    expect(normalizeSpanish('-5 grados')).toBe('menos cinco grados');
  });
});
