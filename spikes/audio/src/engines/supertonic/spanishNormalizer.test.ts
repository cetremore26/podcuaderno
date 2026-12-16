import { describe, expect, it } from 'vitest';
import { normalizeSpanish, numberToWords } from './spanishNormalizer';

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
});
