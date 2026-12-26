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
    expect(normalizeSpanish('2 H2 + O2 → 2 H2O')).toBe('dos H dos más O dos produce dos H dos O');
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

describe('normalizeSpanish of what study notes often contain', () => {
  it('reads dates as day, month and year', () => {
    expect(normalizeSpanish('Examen el 15/03/2024 y entrega el 1-4-2025.')).toBe(
      'Examen el quince de marzo de dos mil veinticuatro y entrega el primero de abril de dos mil veinticinco.',
    );
    expect(normalizeSpanish('Desde 2024-12-26.')).toBe(
      'Desde veintiséis de diciembre de dos mil veinticuatro.',
    );
    expect(normalizeSpanish('El 32/01/2024 y el 10/13/2024')).toBe(
      'El treinta y dos/uno/dos mil veinticuatro y el diez/trece/dos mil veinticuatro',
    );
    expect(normalizeSpanish('El 00/01/2024')).toBe('El cero/uno/dos mil veinticuatro');
  });

  it('reads times', () => {
    expect(normalizeSpanish('De 8:00 h a 14:30, o a la 1:05 y a las 21:15.')).toBe(
      'De ocho en punto a catorce y treinta, o a la una y cinco y a las veintiuna y quince.',
    );
  });

  it('reads ordinals with their gender', () => {
    expect(
      normalizeSpanish('El 1.º y la 2.ª fila; el 1.er puesto; el 3er día; la 10.ª; el 12.º'),
    ).toBe('El primero y la segunda fila; el primer puesto; el tercer día; la décima; el doce');
    expect(normalizeSpanish('El 0.º')).toBe('El cero');
  });

  it('reads pesos, dollars and the number sign', () => {
    expect(normalizeSpanish('Cuesta $ 5.000, US$ 20 o $1.')).toBe(
      'Cuesta cinco mil pesos, veinte dólares o un peso.',
    );
    expect(normalizeSpanish('La ley N.º 30 y el Nº 4.')).toBe(
      'La ley número treinta y el número cuatro.',
    );
  });

  it('reads eras and versus, keeping the period that ends a sentence', () => {
    expect(normalizeSpanish('Del 300 a. C. al 1500 d.C. Luego vino otra era.')).toBe(
      'Del trescientos antes de Cristo al mil quinientos después de Cristo. Luego vino otra era.',
    );
    expect(normalizeSpanish('Nació en el 63 a. C. y murió en el 14 d. C.')).toBe(
      'Nació en el sesenta y tres antes de Cristo y murió en el catorce después de Cristo.',
    );
    expect(normalizeSpanish('Roma vs. Cartago')).toBe('Roma versus Cartago');
  });

  it('reads units in singular and plural', () => {
    expect(normalizeSpanish('Mide 1 cm, 2,5 mm y 1 km; pesa 10 mg; caben 1 ml y 5 mL.')).toBe(
      'Mide un centímetro, dos coma cinco milímetros y un kilómetro; pesa diez miligramos; caben un mililitro y cinco mililitros.',
    );
    expect(normalizeSpanish('Pesa 3 GB, 1 MB; dura 1 h y 45 min; 1 min.')).toBe(
      'Pesa tres gigabytes, un megabyte; dura una hora y cuarenta y cinco minutos; un minuto.',
    );
    expect(
      normalizeSpanish('A 1 km/h, 1 kg, 1 °C, 98 °F, 1 °F, 1 °, un ángulo de 90° y 1 %.'),
    ).toBe(
      'A un kilómetro por hora, un kilogramo, un grado Celsius, noventa y ocho grados Fahrenheit, un grado Fahrenheit, un grado, un ángulo de noventa grados y uno por ciento.',
    );
  });

  it('reads the signs of comparisons and formulas', () => {
    expect(normalizeSpanish('x ≥ 2, y ≤ 3, a ≠ b, 5 ± 1, 3 × 4, 2x3, a < b y c > d')).toBe(
      'x mayor o igual que dos, y menor o igual que tres, a distinto de b, cinco más o menos uno, tres por cuatro, dos por tres, a menor que b y c mayor que d',
    );
    expect(normalizeSpanish('a × b')).toBe('a por b');
  });

  it('says «enlace» instead of reading a web address', () => {
    expect(normalizeSpanish('Lee https://example.com/a?b=1. También www.example.org, y ya.')).toBe(
      'Lee enlace. También enlace, y ya.',
    );
  });
});
